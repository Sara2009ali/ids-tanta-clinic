-- Patient data protection (Egypt PDPL, Law 151/2020): consent records,
-- data export and erasure of a patient's personal data.
--
-- * patient_consents: an append-only history of what the patient agreed
--   to (processing their health data, being messaged), how, and who
--   recorded it. The latest row per kind is the current answer.
-- * patients.erased_at + erase_patient(): removes everything that
--   identifies the patient (name, contacts, IDs, photo, files, free-text
--   notes everywhere) but keeps the structured clinic records (invoice
--   amounts, payments, procedures, chart, appointment times), which the
--   clinic still needs for its accounts and reports. The name becomes the
--   patient number ("#000123"), so every screen that shows a name keeps
--   working, in either language.
-- * New permission patients.privacy (export + erase), for admins only:
--   both reveal or destroy a whole record at once.

-- ---------------------------------------------------------------------------
-- permission
-- ---------------------------------------------------------------------------
insert into public.permissions (key, label)
values ('patients.privacy', 'Export or erase a patient''s personal data')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.key = 'admin' and p.key = 'patients.privacy'
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- erasure markers (used by the consent policy below)
-- ---------------------------------------------------------------------------
alter table public.patients add column erased_at timestamptz;
alter table public.patients add column erased_by uuid references public.staff_profiles (id) on delete set null;

-- ---------------------------------------------------------------------------
-- consents
-- ---------------------------------------------------------------------------
create table public.patient_consents (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id) on delete restrict,
  patient_id uuid not null references public.patients (id) on delete cascade,
  kind text not null check (kind in ('data_processing', 'messages')),
  granted boolean not null,
  method text not null check (method in ('signed_form', 'verbal', 'electronic')),
  given_by text not null default 'patient' check (given_by in ('patient', 'guardian')),
  note text check (char_length(note) <= 500),
  recorded_by uuid references public.staff_profiles (id) on delete set null,
  recorded_at timestamptz not null default now()
);

create index patient_consents_patient_idx on public.patient_consents (patient_id, kind, recorded_at desc);
create index patient_consents_clinic_id_idx on public.patient_consents (clinic_id);

alter table public.patient_consents enable row level security;

create policy "clinic staff can read patient consents"
  on public.patient_consents for select
  to authenticated
  using (clinic_id = (select private.current_clinic_id()));

create policy "staff with patients.edit can record consents"
  on public.patient_consents for insert
  to authenticated
  with check (
    clinic_id = (select private.current_clinic_id())
    and (select private.has_permission('patients.edit'))
    and recorded_by = (select auth.uid())
    and exists (
      select 1 from public.patients p
      where p.id = patient_id and p.clinic_id = patient_consents.clinic_id and p.erased_at is null
    )
  );
-- No update/delete policies: the history is append-only. Withdrawing is a
-- new row with granted = false.

-- ---------------------------------------------------------------------------
-- erasure
-- ---------------------------------------------------------------------------

-- Erases the patient's personal data and returns the storage paths of
-- their files and photo, which the caller removes from the patient-files
-- bucket (SQL can't delete storage objects).
create or replace function public.erase_patient(p_patient_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clinic uuid := private.current_clinic_id();
  v_staff uuid;
  v_patient public.patients;
  v_paths text[];
  v_related uuid[];
begin
  if not private.has_permission('patients.privacy') then
    raise exception 'permission denied' using errcode = '42501';
  end if;

  select * into v_patient from public.patients
  where id = p_patient_id and clinic_id = v_clinic
  for update;
  if not found then
    raise exception 'patient not found' using errcode = 'P0002';
  end if;
  if v_patient.erased_at is not null then
    return '{}';
  end if;

  v_staff := auth.uid();

  select coalesce(array_agg(storage_path), '{}') into v_paths
  from public.patient_files where patient_id = p_patient_id;
  if v_patient.photo_path is not null then
    v_paths := v_paths || v_patient.photo_path;
  end if;

  -- Records that only hold personal or free-text data go entirely.
  delete from public.patient_files where patient_id = p_patient_id;
  delete from public.patient_medical_alerts where patient_id = p_patient_id;
  delete from public.patient_clinical_notes where patient_id = p_patient_id;

  update public.patient_clinical_info
  set medical_conditions = '{}', allergies = '{}', current_medications = '{}',
      dental_history = null, chief_complaint = null, notes = null
  where patient_id = p_patient_id;

  update public.patient_insurance
  set member_id = null, group_number = null, notes = null
  where patient_id = p_patient_id;

  update public.patient_consents set note = null where patient_id = p_patient_id;

  -- Structured records stay; their free-text notes go.
  update public.appointments set notes = null, chief_complaint = null where patient_id = p_patient_id;
  update public.appointment_status_history set note = null
  where appointment_id in (select id from public.appointments where patient_id = p_patient_id);
  update public.invoices set notes = null where patient_id = p_patient_id;
  update public.payments set notes = null, reference = null
  where invoice_id in (select id from public.invoices where patient_id = p_patient_id);
  update public.recalls set notes = null, dismissed_reason = null where patient_id = p_patient_id;
  update public.treatment_records set notes = null where patient_id = p_patient_id;
  update public.treatment_plan_items set notes = null
  where treatment_plan_id in (select id from public.treatment_plans where patient_id = p_patient_id);
  update public.patient_tooth_state set notes = null where patient_id = p_patient_id;
  update public.patient_tooth_events set notes = null where patient_id = p_patient_id;

  -- Notifications and audit details name the patient: drop them / their details.
  select array_agg(id) into v_related from (
    select p_patient_id as id
    union all select id from public.appointments where patient_id = p_patient_id
    union all select id from public.invoices where patient_id = p_patient_id
    union all select id from public.recalls where patient_id = p_patient_id
    union all select id from public.treatment_records where patient_id = p_patient_id
  ) ids;
  delete from public.notifications where clinic_id = v_clinic and entity_id = any (v_related);
  update public.audit_log set changes = null where clinic_id = v_clinic and entity_id = any (v_related);

  update public.patients
  set first_name = '#' || v_patient.patient_number,
      last_name = '',
      date_of_birth = null, gender = null, phone = null, email = null, address = null,
      national_id = null, occupation = null, referral_source = null,
      emergency_contact_name = null, emergency_contact_phone = null,
      insurance_provider = null, insurance_policy_number = null,
      photo_path = null, tags = '{}',
      status = 'archived',
      erased_at = now(), erased_by = v_staff, updated_by = v_staff
  where id = p_patient_id;

  insert into public.audit_log (clinic_id, actor_id, action, entity_type, entity_id)
  values (v_clinic, v_staff, 'patient.erased', 'patient', p_patient_id);

  return v_paths;
end;
$$;

revoke all on function public.erase_patient(uuid) from public, anon;
grant execute on function public.erase_patient(uuid) to authenticated;

-- An erased record stays erased: personal fields can't be filled in again
-- (e.g. by an edit form left open), and erased_at can't be cleared.
create or replace function private.keep_patient_erased()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.erased_at is not null and (
    new.erased_at is distinct from old.erased_at
    or (new.first_name, new.last_name, new.phone, new.email, new.address, new.national_id,
        new.date_of_birth, new.gender, new.occupation, new.referral_source,
        new.emergency_contact_name, new.emergency_contact_phone,
        new.insurance_provider, new.insurance_policy_number, new.photo_path)
       is distinct from
       (old.first_name, old.last_name, old.phone, old.email, old.address, old.national_id,
        old.date_of_birth, old.gender, old.occupation, old.referral_source,
        old.emergency_contact_name, old.emergency_contact_phone,
        old.insurance_provider, old.insurance_policy_number, old.photo_path)
  ) then
    raise exception 'patient data was erased' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger keep_patient_erased
  before update on public.patients
  for each row execute function private.keep_patient_erased();
