-- Installment plans on invoices (Phase: sell-ready core).
--
-- A clinic can split an issued invoice into dated installments
-- (e.g. 3 x 2,000 EGP on the 1st of each month). Payments are still
-- recorded against the invoice exactly as before, through the existing
-- payments table and recalculate_invoice_totals(); nothing about how money
-- is recorded changes.
--
-- Which installments are paid is DERIVED, never stored: the invoice's
-- paid_amount is applied to its installments in due-date order (the
-- earliest one is covered first). A refund lowers paid_amount, and the
-- latest covered installment becomes unpaid again automatically. This
-- avoids a second money ledger that could drift from payments.
--
-- An installment is overdue when its due_date has passed (in the clinic's
-- day) and paid_amount does not cover it. That gives the scheduler a real
-- due date to alert on, which invoices alone never had (see the note in
-- lib/scheduler/registry.ts).

create table public.invoice_installments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  sequence int not null check (sequence >= 1),
  due_date date not null,
  amount numeric(10, 2) not null check (amount > 0),
  created_by uuid references public.staff_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint invoice_installments_invoice_sequence_unique unique (invoice_id, sequence)
);

create index invoice_installments_clinic_id_idx on public.invoice_installments (clinic_id);
create index invoice_installments_invoice_id_idx on public.invoice_installments (invoice_id);
create index invoice_installments_due_date_idx on public.invoice_installments (due_date);

alter table public.invoice_installments enable row level security;

create policy "billing staff can view invoice installments"
  on public.invoice_installments for select
  to authenticated
  using (
    (clinic_id = (select private.current_clinic_id()) or (select private.current_staff_role()) = 'super_admin')
    and (select private.has_permission('billing.view'))
  );

create policy "billing staff can manage invoice installments"
  on public.invoice_installments for all
  to authenticated
  using (
    (clinic_id = (select private.current_clinic_id()) or (select private.current_staff_role()) = 'super_admin')
    and (select private.has_permission('billing.edit'))
  )
  with check (
    (clinic_id = (select private.current_clinic_id()) or (select private.current_staff_role()) = 'super_admin')
    and (select private.has_permission('billing.edit'))
  );

-- Replaces an invoice's whole installment schedule in one transaction, so
-- a failure half-way never leaves a partial plan. SECURITY INVOKER: every
-- read and write below goes through the caller's RLS, so a user can only
-- touch invoices of their own clinic and only with billing.edit.
-- p_items: [{"due_date": "2027-01-01", "amount": 2000}, ...]; an empty
-- array removes the plan.
create or replace function public.replace_invoice_installments(p_invoice_id uuid, p_items jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_invoice record;
  v_sum numeric(10, 2);
  v_count int;
begin
  select id, clinic_id, status, total into v_invoice
  from public.invoices
  where id = p_invoice_id and deleted_at is null;

  if not found then
    raise exception 'invoice not found';
  end if;

  if v_invoice.status not in ('unpaid', 'partially_paid') then
    raise exception 'installments need an issued, unpaid invoice';
  end if;

  v_count := coalesce(jsonb_array_length(p_items), 0);

  if v_count > 0 then
    if v_count > 60 then
      raise exception 'too many installments';
    end if;

    select coalesce(sum((item ->> 'amount')::numeric(10, 2)), 0) into v_sum
    from jsonb_array_elements(p_items) as item;

    if v_sum <> v_invoice.total then
      raise exception 'installments must add up to the invoice total';
    end if;
  end if;

  delete from public.invoice_installments where invoice_id = p_invoice_id;

  insert into public.invoice_installments (clinic_id, invoice_id, sequence, due_date, amount, created_by)
  select
    v_invoice.clinic_id,
    p_invoice_id,
    row_number() over (order by (item ->> 'due_date')::date, ordinality),
    (item ->> 'due_date')::date,
    (item ->> 'amount')::numeric(10, 2),
    auth.uid()
  from jsonb_array_elements(p_items) with ordinality as t(item, ordinality);
end;
$$;

revoke all on function public.replace_invoice_installments(uuid, jsonb) from public, anon;
grant execute on function public.replace_invoice_installments(uuid, jsonb) to authenticated;

insert into public.notification_sources (key, label, default_type, default_priority, module)
values ('billing.installment_overdue', 'Overdue installment', 'warning', 'high', 'billing')
on conflict (key) do nothing;
