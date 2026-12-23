-- Staff belong to a branch, and only see that branch.
--
-- staff_profiles.branch_id: the branch someone works in. null = every
-- branch, which is always the case for admins (the owner/manager). Someone
-- with a branch sees that branch's appointments, chairs, invoices and
-- payments, and the patients registered there or booked there, and nothing
-- of the other branches. Enforced here with restrictive policies, so it
-- holds whatever the app does: they narrow the existing policies and never
-- grant anything new.
--
-- Still shared by the whole clinic on purpose: services and prices,
-- insurance companies, stock, and colleagues' names.

-- ---------------------------------------------------------------------------
-- Which branch a staff member works in
-- ---------------------------------------------------------------------------
alter table public.branches add constraint branches_clinic_id_id_unique unique (clinic_id, id);

alter table public.staff_profiles
  add column branch_id uuid,
  add constraint staff_profiles_branch_fkey
    foreign key (clinic_id, branch_id) references public.branches (clinic_id, id) on delete restrict,
  -- Admins run the whole clinic; one tied to a branch could simply untie themselves.
  add constraint staff_profiles_admin_all_branches
    check (branch_id is null or role not in ('admin', 'super_admin'));

create index staff_profiles_branch_id_idx on public.staff_profiles (branch_id);

-- One-branch clinics: tie their staff to that branch now. Nothing changes
-- for them today, and when a second branch opens they don't see it by accident.
update public.staff_profiles s
set branch_id = b.id
from public.branches b
where b.clinic_id = s.clinic_id
  and s.role not in ('admin', 'super_admin')
  and (select count(*) from public.branches x where x.clinic_id = s.clinic_id) = 1;

create or replace function private.current_branch_id()
returns uuid
language sql
security definer
stable
set search_path = ''
as $$
  select branch_id from public.staff_profiles where id = auth.uid()
$$;

-- ---------------------------------------------------------------------------
-- Which branch a patient is registered in
-- ---------------------------------------------------------------------------
alter table public.patients add column branch_id uuid references public.branches (id) on delete restrict;

-- Without firing the rows' own triggers (updated_at stays as it was).
alter table public.patients disable trigger user;
update public.patients p
set branch_id = coalesce(
  (select a.branch_id from public.appointments a
   where a.patient_id = p.id and a.deleted_at is null
   order by a.scheduled_start desc limit 1),
  private.default_branch_id(p.clinic_id)
);
alter table public.patients enable trigger user;

alter table public.patients alter column branch_id set not null;
create index patients_branch_id_idx on public.patients (branch_id);
create index appointments_branch_patient_idx on public.appointments (branch_id, patient_id) where deleted_at is null;

-- Same as 0048, except that a missing branch is now the staff member's own
-- branch when they have one, before falling back to the clinic's default.
create or replace function private.assign_branch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch_clinic uuid;
  v_chair_branch uuid;
begin
  if new.branch_id is null and tg_table_name = 'invoices' then
    if new.appointment_id is not null then
      select branch_id into new.branch_id from public.appointments where id = new.appointment_id;
    end if;
  end if;
  if new.branch_id is null and tg_table_name <> 'doctor_weekly_hours' then
    new.branch_id := coalesce(private.current_branch_id(), private.default_branch_id(new.clinic_id));
  end if;

  if new.branch_id is not null then
    select clinic_id into v_branch_clinic from public.branches where id = new.branch_id;
    if v_branch_clinic is distinct from new.clinic_id then
      raise exception 'branch belongs to another clinic' using errcode = '23503';
    end if;
  end if;

  if tg_table_name = 'appointments' then
    if new.chair_id is not null then
      select branch_id into v_chair_branch from public.chairs where id = new.chair_id;
      if v_chair_branch is distinct from new.branch_id then
        raise exception 'chair is in another branch' using errcode = '23514';
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger assign_branch before insert or update of branch_id on public.patients
  for each row execute function private.assign_branch();

-- ---------------------------------------------------------------------------
-- What someone with a branch can reach
-- ---------------------------------------------------------------------------
create policy "branch staff see their own branch"
  on public.branches as restrictive for select to authenticated
  using ((select private.current_branch_id()) is null or id = (select private.current_branch_id()));

create policy "branch staff stay in their branch"
  on public.appointments as restrictive for all to authenticated
  using ((select private.current_branch_id()) is null or branch_id = (select private.current_branch_id()));

create policy "branch staff stay in their branch"
  on public.chairs as restrictive for all to authenticated
  using ((select private.current_branch_id()) is null or branch_id = (select private.current_branch_id()));

create policy "branch staff stay in their branch"
  on public.invoices as restrictive for all to authenticated
  using ((select private.current_branch_id()) is null or branch_id = (select private.current_branch_id()));

-- Hours without a branch apply everywhere.
create policy "branch staff stay in their branch"
  on public.doctor_weekly_hours as restrictive for all to authenticated
  using (
    (select private.current_branch_id()) is null
    or branch_id is null
    or branch_id = (select private.current_branch_id())
  );

-- Registered here, or booked here (a patient the manager books into a
-- second branch becomes visible there, medical file included).
create policy "branch staff see their branch's patients"
  on public.patients as restrictive for all to authenticated
  using (
    (select private.current_branch_id()) is null
    or branch_id = (select private.current_branch_id())
    or id in (
      select a.patient_id from public.appointments a
      where a.branch_id = (select private.current_branch_id()) and a.deleted_at is null
    )
  );

-- Everything filed under a patient, visit or invoice follows it. The inner
-- selects run under the policies above.
do $$
declare
  t text;
begin
  foreach t in array array[
    'patient_clinical_info', 'patient_clinical_notes', 'patient_consents', 'patient_files',
    'patient_insurance', 'patient_medical_alerts', 'patient_messages', 'patient_tooth_events',
    'patient_tooth_state', 'recalls', 'treatment_plans', 'treatment_records'
  ] loop
    execute format(
      'create policy "branch staff see their branch''s patients" on public.%I as restrictive for all to authenticated
       using ((select private.current_branch_id()) is null or patient_id in (select id from public.patients))', t);
  end loop;

  foreach t in array array['invoice_items', 'invoice_installments', 'payments'] loop
    execute format(
      'create policy "branch staff stay in their branch" on public.%I as restrictive for all to authenticated
       using ((select private.current_branch_id()) is null or invoice_id in (select id from public.invoices))', t);
  end loop;
end $$;

create policy "branch staff see their branch's patients"
  on public.treatment_plan_items as restrictive for all to authenticated
  using ((select private.current_branch_id()) is null or treatment_plan_id in (select id from public.treatment_plans));

create policy "branch staff stay in their branch"
  on public.appointment_status_history as restrictive for all to authenticated
  using ((select private.current_branch_id()) is null or appointment_id in (select id from public.appointments));

-- The log holds names and amounts from every branch: branch staff see their
-- own actions and their patients' history.
create policy "branch staff see their own part of the log"
  on public.audit_log as restrictive for select to authenticated
  using (
    (select private.current_branch_id()) is null
    or actor_id = (select auth.uid())
    or (entity_type = 'patient' and entity_id in (select id from public.patients))
  );

-- Doctors' pay. A doctor always sees their own; a branch accountant sees
-- earnings from their branch's invoices only. Rates and settlements cover
-- the whole clinic, so changing them takes someone with every branch.
create or replace function private.invoice_branch_id(p_invoice_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select branch_id from public.invoices where id = p_invoice_id
$$;

create policy "branch staff stay in their branch"
  on public.doctor_earnings as restrictive for all to authenticated
  using (
    (select private.current_branch_id()) is null
    or doctor_id = (select auth.uid())
    or private.invoice_branch_id(invoice_id) = (select private.current_branch_id())
  );

create policy "branch staff see their own settlements"
  on public.doctor_settlements as restrictive for all to authenticated
  using ((select private.current_branch_id()) is null or doctor_id = (select auth.uid()));

create policy "branch staff can't add compensation rules"
  on public.compensation_rules as restrictive for insert to authenticated
  with check ((select private.current_branch_id()) is null);
create policy "branch staff can't change compensation rules"
  on public.compensation_rules as restrictive for update to authenticated
  using ((select private.current_branch_id()) is null);
create policy "branch staff can't delete compensation rules"
  on public.compensation_rules as restrictive for delete to authenticated
  using ((select private.current_branch_id()) is null);
create policy "branch staff see shared and own compensation rules"
  on public.compensation_rules as restrictive for select to authenticated
  using ((select private.current_branch_id()) is null or doctor_id is null or doctor_id = (select auth.uid()));

-- run_doctor_settlement() runs as its owner, past the policies above.
create or replace function private.settlement_needs_all_branches()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.current_branch_id() is not null then
    raise exception 'settlements need access to every branch' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger settlement_needs_all_branches
  before insert on public.doctor_settlements
  for each row execute function private.settlement_needs_all_branches();

-- Files are stored as <clinic>/<patient>/<file>.
create policy "branch staff reach their branch's patient files"
  on storage.objects as restrictive for all to authenticated
  using (
    bucket_id <> 'patient-files'
    or (select private.current_branch_id()) is null
    or (storage.foldername(name))[2] in (select id::text from public.patients)
  );

-- ---------------------------------------------------------------------------
-- Notifications carry patient names, so they only go to staff who can open
-- what they're about. Done where recipients are written: every sender (the
-- app, the daily job, database triggers) goes through it.
-- ---------------------------------------------------------------------------
create or replace function private.skip_other_branch_recipient()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
  v_type text;
  v_id uuid;
  v_patient uuid;
  v_ok boolean := true;
begin
  select branch_id into v_branch from public.staff_profiles where id = new.staff_id;
  if v_branch is null then
    return new;
  end if;

  select entity_type, entity_id into v_type, v_id from public.notifications where id = new.notification_id;

  if v_type = 'appointment' then
    v_ok := exists (select 1 from public.appointments where id = v_id and branch_id = v_branch);
  elsif v_type = 'invoice' then
    v_ok := private.invoice_branch_id(v_id) = v_branch;
  elsif v_type = 'payment' then
    v_ok := exists (select 1 from public.payments p join public.invoices i on i.id = p.invoice_id
                    where p.id = v_id and i.branch_id = v_branch);
  elsif v_type in ('patient', 'recall') then
    if v_type = 'patient' then
      v_patient := v_id;
    else
      select patient_id into v_patient from public.recalls where id = v_id;
    end if;
    v_ok := exists (select 1 from public.patients where id = v_patient and branch_id = v_branch)
         or exists (select 1 from public.appointments where patient_id = v_patient and branch_id = v_branch and deleted_at is null);
  end if;

  if coalesce(v_ok, false) then
    return new;
  end if;
  return null;
end;
$$;

create trigger skip_other_branch_recipient
  before insert on public.notification_recipients
  for each row execute function private.skip_other_branch_recipient();
