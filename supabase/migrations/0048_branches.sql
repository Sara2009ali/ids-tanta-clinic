-- Multi-branch clinics.
--
-- A clinic can have several branches. What happens *at a place* belongs to
-- a branch: appointments, chairs, invoices (payments follow their invoice)
-- and, optionally, a doctor's weekly hours. Everything else stays shared
-- across the clinic: patients (one file, any branch), services and prices,
-- staff, insurance, compensation.
--
-- Rollout without breaking anything: every clinic gets one default branch
-- (named after the clinic), all existing rows move into it, and inserts
-- that don't say which branch land in the default one — so code that
-- doesn't know about branches yet keeps working, and a one-branch clinic
-- sees no difference.
--
-- Not in this step (on purpose): limiting staff to certain branches, and
-- per-branch inventory stock. Branches are a way to organise the clinic's
-- data here, not a security boundary between branches.

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  address text check (char_length(address) <= 300),
  phone text check (char_length(phone) <= 40),
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint branches_clinic_name_unique unique (clinic_id, name),
  -- The default branch is where branch-less inserts go, so it must stay usable.
  constraint branches_default_is_active check (not is_default or is_active)
);

create unique index branches_one_default_per_clinic on public.branches (clinic_id) where is_default;
create index branches_clinic_id_idx on public.branches (clinic_id);

create trigger set_updated_at
  before update on public.branches
  for each row execute function public.set_updated_at();

alter table public.branches enable row level security;

create policy "clinic staff can view branches"
  on public.branches for select
  to authenticated
  using (clinic_id = (select private.current_clinic_id()) or (select private.current_staff_role()) = 'super_admin');

create policy "settings managers can add branches"
  on public.branches for insert
  to authenticated
  with check (clinic_id = (select private.current_clinic_id()) and (select private.has_permission('settings.manage')));

create policy "settings managers can edit branches"
  on public.branches for update
  to authenticated
  using (clinic_id = (select private.current_clinic_id()) and (select private.has_permission('settings.manage')))
  with check (clinic_id = (select private.current_clinic_id()));
-- No delete: a branch with history is deactivated instead.

-- Making a branch the default un-defaults the previous one (same clinic).
create or replace function private.single_default_branch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_default and (tg_op = 'INSERT' or not old.is_default) then
    update public.branches set is_default = false
    where clinic_id = new.clinic_id and id <> new.id and is_default;
  end if;
  -- Depth 1 only: the un-default above, run as a nested update, is the
  -- legitimate way the previous default loses its flag.
  if tg_op = 'UPDATE' and old.is_default and not new.is_default and pg_trigger_depth() = 1
     and not exists (select 1 from public.branches where clinic_id = new.clinic_id and id <> new.id and is_default) then
    raise exception 'a clinic needs a default branch' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger single_default_branch
  before insert or update of is_default on public.branches
  for each row execute function private.single_default_branch();

create or replace function private.default_branch_id(p_clinic_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.branches where clinic_id = p_clinic_id and is_default
$$;

-- Every existing clinic gets its default branch, and every new clinic too.
insert into public.branches (clinic_id, name, address, phone, is_default)
select id, name, address, phone, true from public.clinics;

create or replace function private.create_default_branch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.branches (clinic_id, name, address, phone, is_default)
  values (new.id, new.name, new.address, new.phone, true);
  return new;
end;
$$;

create trigger create_default_branch
  after insert on public.clinics
  for each row execute function private.create_default_branch();

-- ---------------------------------------------------------------------------
-- branch columns
-- ---------------------------------------------------------------------------
alter table public.chairs add column branch_id uuid references public.branches (id) on delete restrict;
alter table public.appointments add column branch_id uuid references public.branches (id) on delete restrict;
alter table public.invoices add column branch_id uuid references public.branches (id) on delete restrict;
-- null = the doctor works these hours at any branch (how all existing hours behave).
alter table public.doctor_weekly_hours add column branch_id uuid references public.branches (id) on delete restrict;

-- Backfill without firing the rows' own update triggers (updated_at, audit
-- side effects); the guard triggers below don't exist yet.
update public.chairs c set branch_id = private.default_branch_id(c.clinic_id);
update public.appointments a set branch_id = private.default_branch_id(a.clinic_id);
update public.invoices i set branch_id = private.default_branch_id(i.clinic_id);

alter table public.chairs alter column branch_id set not null;
alter table public.appointments alter column branch_id set not null;
alter table public.invoices alter column branch_id set not null;

create index chairs_branch_id_idx on public.chairs (branch_id);

-- "Chair 1" can exist in every branch: chair names are unique per branch now.
alter table public.chairs drop constraint chairs_clinic_label_unique;
alter table public.chairs add constraint chairs_branch_label_unique unique (branch_id, label);

-- New clinics' starter chairs (0008) now conflict on the per-branch name.
-- create_default_branch runs first (AFTER triggers fire in name order),
-- so assign_branch puts these chairs in the new default branch.
create or replace function public.seed_clinic_appointment_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.visit_types (clinic_id, name, default_duration_minutes, color) values
    (new.id, 'Consultation', 30, '#6366f1'),
    (new.id, 'Cleaning', 30, '#22c55e'),
    (new.id, 'Filling', 45, '#f59e0b'),
    (new.id, 'Root Canal', 60, '#ef4444'),
    (new.id, 'Follow-up', 15, '#8b5cf6'),
    (new.id, 'Emergency', 30, '#dc2626')
  on conflict (clinic_id, name) do nothing;

  insert into public.chairs (clinic_id, label) values
    (new.id, 'Chair 1'),
    (new.id, 'Chair 2')
  on conflict (branch_id, label) do nothing;

  return new;
end;
$$;
create index appointments_branch_start_idx on public.appointments (branch_id, scheduled_start);
create index invoices_branch_id_idx on public.invoices (branch_id);
create index doctor_weekly_hours_branch_id_idx on public.doctor_weekly_hours (branch_id);

-- Fills in a missing branch (the appointment's for an invoice, else the
-- clinic default) and refuses a branch of another clinic, or an
-- appointment in one branch on a chair of another.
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
  -- Nested IFs: plpgsql only resolves new.<column> when the statement
  -- runs, and appointment_id/chair_id exist on one table each.
  if new.branch_id is null and tg_table_name = 'invoices' then
    if new.appointment_id is not null then
      select branch_id into new.branch_id from public.appointments where id = new.appointment_id;
    end if;
  end if;
  if new.branch_id is null and tg_table_name <> 'doctor_weekly_hours' then
    new.branch_id := private.default_branch_id(new.clinic_id);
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

create trigger assign_branch before insert or update of branch_id, chair_id on public.appointments
  for each row execute function private.assign_branch();
create trigger assign_branch before insert or update of branch_id on public.chairs
  for each row execute function private.assign_branch();
create trigger assign_branch before insert or update of branch_id on public.invoices
  for each row execute function private.assign_branch();
create trigger assign_branch before insert or update of branch_id on public.doctor_weekly_hours
  for each row execute function private.assign_branch();

-- ---------------------------------------------------------------------------
-- Revenue chart per branch (null = whole clinic). Same body as 0034 plus the
-- invoice's branch; a new overload, so the 3-argument one is dropped.
-- ---------------------------------------------------------------------------
drop function if exists public.report_revenue_series(date, date, text);

create or replace function public.report_revenue_series(
  p_start date,
  p_end date,
  p_bucket text,
  p_branch_id uuid default null
)
returns table (bucket_start date, revenue numeric)
language sql
stable
set search_path = ''
as $$
  select
    date_trunc(p_bucket, p.paid_at)::date as bucket_start,
    sum(case when p.type = 'refund' then -p.amount else p.amount end) as revenue
  from public.payments p
  join public.invoices i on i.id = p.invoice_id
  where p.clinic_id = (select private.current_clinic_id())
    and p.deleted_at is null
    and p.paid_at >= p_start::timestamptz
    and p.paid_at < (p_end + 1)::timestamptz
    and (p_branch_id is null or i.branch_id = p_branch_id)
  group by 1
  order by 1
$$;
