-- 0045: restore the "missing compensation rule" notification.
--
-- 0016 made sync_doctor_compensation() notify compensation.manage holders
-- when a payment had no matching rate. 0026 rewrote the function for
-- per-procedure grouping and dropped that call, so since then the
-- 'unresolved' earning and audit row were still written but nobody was
-- told. This is 0026's function unchanged, plus the notification, now
-- deduplicated per payment with create_notification's event_key (0040).

create or replace function public.sync_doctor_compensation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice_appointment_id uuid;
  v_invoice_subtotal numeric(10, 2);
  v_invoice_clinic_id uuid;
  v_doctor_id uuid;
  v_entry_type text;
  v_group record;
  v_rule public.compensation_rules;
  v_full_compensation numeric(10, 2);
  v_amount numeric(10, 2);
  v_existing record;
  v_recipient_staff_ids uuid[];
  v_doctor_full_name text;
begin
  if tg_op = 'INSERT' then
    if new.deleted_at is not null then
      return new;
    end if;

    select i.appointment_id, i.subtotal, i.clinic_id
      into v_invoice_appointment_id, v_invoice_subtotal, v_invoice_clinic_id
      from public.invoices i
      where i.id = new.invoice_id;

    if v_invoice_appointment_id is null then
      -- No linked appointment: no doctor to attribute to. Deliberately not
      -- an 'unresolved' case (reserved for "doctor known, rule missing") —
      -- out of functional scope, not a configuration gap to flag. Same
      -- behavior as before this migration.
      return new;
    end if;

    select a.doctor_id into v_doctor_id
      from public.appointments a
      where a.id = v_invoice_appointment_id;

    v_entry_type := case when new.type = 'refund' then 'reversal' else 'earning' end;

    for v_group in
      select ii.visit_type_id, coalesce(sum(ii.line_total), 0) as group_subtotal
      from public.invoice_items ii
      where ii.invoice_id = new.invoice_id
      group by ii.visit_type_id
    loop
      select * into v_rule
        from public.resolve_compensation_rule(v_invoice_clinic_id, v_doctor_id, v_group.visit_type_id, new.paid_at::date);

      if v_rule.id is null then
        insert into public.doctor_earnings (
          clinic_id, doctor_id, invoice_id, payment_id, compensation_rule_id, entry_type, amount, visit_type_id, rate_snapshot
        ) values (
          v_invoice_clinic_id, v_doctor_id, new.invoice_id, new.id, null, 'unresolved', 0, v_group.visit_type_id, null
        )
        on conflict (payment_id, visit_type_id, entry_type) do nothing;

        insert into public.audit_log (clinic_id, actor_id, action, entity_type, entity_id, changes)
        values (
          v_invoice_clinic_id, new.created_by, 'compensation.rule_missing', 'payment', new.id,
          jsonb_build_object('invoice_id', new.invoice_id, 'doctor_id', v_doctor_id, 'visit_type_id', v_group.visit_type_id)
        );

        -- Restored from 0016: tell every compensation.manage holder. One
        -- notification per payment (event_key), however many procedure
        -- groups are missing a rate. The body must keep matching the
        -- "compensation.rule_missing" template in src/lib/notifications/templates.ts.
        select array_agg(distinct sp.id) into v_recipient_staff_ids
        from public.staff_profiles sp
        join public.role_permissions rp on rp.role_id = sp.role_id
        join public.permissions perm on perm.id = rp.permission_id
        where sp.clinic_id = v_invoice_clinic_id
          and perm.key = 'compensation.manage'
          and sp.deleted_at is null
          and sp.is_active;

        select full_name into v_doctor_full_name from public.staff_profiles where id = v_doctor_id;

        perform public.create_notification(
          p_clinic_id => v_invoice_clinic_id,
          p_source => 'compensation.rule_missing',
          p_type => 'critical',
          p_priority => 'high',
          p_title => 'Missing compensation rule',
          p_recipient_staff_ids => v_recipient_staff_ids,
          p_body => 'A payment was recorded for Dr. ' || coalesce(v_doctor_full_name, 'Unknown')
            || ' with no matching compensation rate. Add a rule to resolve it.',
          p_entity_type => 'payment',
          p_entity_id => new.id,
          p_requires_action => true,
          p_action_url => '/compensation/rules',
          p_action_label => 'Set a rule',
          p_created_by => new.created_by,
          p_event_key => 'compensation.rule_missing:' || new.id::text
        );

        continue;
      end if;

      v_full_compensation := public.compute_full_compensation(v_rule.type, v_rule.config, v_group.group_subtotal);
      v_amount := round(coalesce(new.amount * (v_full_compensation / nullif(v_invoice_subtotal, 0)), 0), 2);
      if new.type = 'refund' then
        v_amount := -v_amount;
      end if;

      insert into public.doctor_earnings (
        clinic_id, doctor_id, invoice_id, payment_id, compensation_rule_id, entry_type, amount, visit_type_id, rate_snapshot
      ) values (
        v_invoice_clinic_id, v_doctor_id, new.invoice_id, new.id, v_rule.id, v_entry_type, v_amount, v_group.visit_type_id,
        jsonb_build_object(
          'rule_type', v_rule.type,
          'rule_config', v_rule.config,
          'invoice_subtotal', v_invoice_subtotal,
          'group_subtotal', v_group.group_subtotal,
          'payment_amount', new.amount,
          'computed_amount', v_amount
        )
      )
      on conflict (payment_id, visit_type_id, entry_type) do nothing;
    end loop;

    return new;
  end if;

  if tg_op = 'UPDATE' and new.deleted_at is not null and old.deleted_at is null then
    -- One payment can now have produced more than one earning/reversal row
    -- (one per procedure group) — a void must reverse every one of them,
    -- not just the first found. This is the concrete behavior fix a plain
    -- `limit 1` would have silently missed.
    for v_existing in
      select id, clinic_id, doctor_id, invoice_id, compensation_rule_id, amount, visit_type_id, rate_snapshot, settlement_id
      from public.doctor_earnings
      where payment_id = new.id and entry_type in ('earning', 'reversal')
    loop
      if v_existing.settlement_id is null then
        update public.doctor_earnings set voided_at = now() where id = v_existing.id;
      else
        insert into public.doctor_earnings (
          clinic_id, doctor_id, invoice_id, payment_id, compensation_rule_id, entry_type, amount, visit_type_id, rate_snapshot
        ) values (
          v_existing.clinic_id, v_existing.doctor_id, v_existing.invoice_id, new.id, v_existing.compensation_rule_id,
          'correction', -v_existing.amount, v_existing.visit_type_id, v_existing.rate_snapshot
        )
        on conflict (payment_id, visit_type_id, entry_type) do nothing;
      end if;
    end loop;

    return new;
  end if;

  return new;
end;
$$;
