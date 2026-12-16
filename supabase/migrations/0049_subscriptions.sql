-- Dentra's own subscriptions (clinics paying Dentra), through Paymob.
--
-- How it fits together:
-- - subscription_plans: what Dentra sells. Only a super admin creates them;
--   each one is mirrored as a Paymob subscription plan (paymob_plan_id).
--   No prices are seeded here: prices are a business decision made in the app.
-- - clinic_subscriptions: one row per clinic with its status and paid-until
--   date. Existing clinics start as "complimentary" (never locked), new
--   clinics start a free trial whose length comes from billing_settings.
-- - subscription_checkouts: one row per "Subscribe" click, so a Paymob
--   payment can be matched back to the clinic and plan (special_reference).
-- - subscription_events: every Paymob callback as received (deduplicated),
--   for support and so a callback that arrives out of order can still be
--   linked later.
--
-- Only the server (service role, after checking Paymob's HMAC signature)
-- changes a subscription's status. Clinic staff can read their own.

create table public.billing_settings (
  id boolean primary key default true check (id),
  trial_days integer not null default 14 check (trial_days between 0 and 90),
  updated_at timestamptz not null default now()
);
insert into public.billing_settings (id) values (true);

alter table public.billing_settings enable row level security;
create policy "anyone signed in can read billing settings"
  on public.billing_settings for select to authenticated using (true);
create policy "super admins can change billing settings"
  on public.billing_settings for update to authenticated
  using ((select private.current_staff_role()) = 'super_admin')
  with check ((select private.current_staff_role()) = 'super_admin');

create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  name_en text not null check (char_length(btrim(name_en)) between 1 and 60),
  name_ar text not null check (char_length(btrim(name_ar)) between 1 and 60),
  price_egp numeric(10, 2) not null check (price_egp > 0),
  -- The values Paymob accepts for a plan's frequency.
  frequency_days integer not null check (frequency_days in (7, 15, 30, 60, 90, 180, 360)),
  paymob_plan_id bigint unique,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at
  before update on public.subscription_plans
  for each row execute function public.set_updated_at();

alter table public.subscription_plans enable row level security;
create policy "signed-in users can view active plans"
  on public.subscription_plans for select to authenticated
  using (is_active or (select private.current_staff_role()) = 'super_admin');
create policy "super admins can add plans"
  on public.subscription_plans for insert to authenticated
  with check ((select private.current_staff_role()) = 'super_admin');
create policy "super admins can edit plans"
  on public.subscription_plans for update to authenticated
  using ((select private.current_staff_role()) = 'super_admin')
  with check ((select private.current_staff_role()) = 'super_admin');

create type public.subscription_status as enum (
  'complimentary', -- free, never locked (existing clinics, pilots)
  'trialing',
  'active',
  'past_due',      -- a renewal failed; Paymob retries
  'suspended',
  'canceled'       -- no more renewals; usable until current_period_end
);

create table public.clinic_subscriptions (
  clinic_id uuid primary key references public.clinics (id) on delete cascade,
  status public.subscription_status not null,
  plan_id uuid references public.subscription_plans (id),
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  paymob_subscription_id bigint unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at
  before update on public.clinic_subscriptions
  for each row execute function public.set_updated_at();

alter table public.clinic_subscriptions enable row level security;
create policy "clinic staff can view their subscription"
  on public.clinic_subscriptions for select to authenticated
  using (clinic_id = (select private.current_clinic_id()) or (select private.current_staff_role()) = 'super_admin');
create policy "super admins can change subscriptions"
  on public.clinic_subscriptions for update to authenticated
  using ((select private.current_staff_role()) = 'super_admin')
  with check ((select private.current_staff_role()) = 'super_admin');

insert into public.clinic_subscriptions (clinic_id, status)
select id, 'complimentary' from public.clinics;

create or replace function private.start_clinic_trial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days integer;
begin
  select trial_days into v_days from public.billing_settings where id;
  insert into public.clinic_subscriptions (clinic_id, status, trial_ends_at)
  values (new.id, 'trialing', now() + make_interval(days => coalesce(v_days, 14)))
  on conflict (clinic_id) do nothing;
  return new;
end;
$$;

create trigger start_clinic_trial
  after insert on public.clinics
  for each row execute function private.start_clinic_trial();

create table public.subscription_checkouts (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics (id) on delete cascade,
  plan_id uuid not null references public.subscription_plans (id),
  special_reference text not null unique,
  amount_egp numeric(10, 2) not null check (amount_egp > 0),
  intention_id text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  paymob_transaction_id bigint unique,
  created_by uuid not null references public.staff_profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index subscription_checkouts_clinic_idx on public.subscription_checkouts (clinic_id, created_at desc);

create trigger set_updated_at
  before update on public.subscription_checkouts
  for each row execute function public.set_updated_at();

alter table public.subscription_checkouts enable row level security;
create policy "settings managers can view checkouts"
  on public.subscription_checkouts for select to authenticated
  using (
    (clinic_id = (select private.current_clinic_id()) and (select private.has_permission('settings.manage')))
    or (select private.current_staff_role()) = 'super_admin'
  );
create policy "settings managers can start a checkout"
  on public.subscription_checkouts for insert to authenticated
  with check (
    clinic_id = (select private.current_clinic_id())
    and (select private.has_permission('settings.manage'))
    and created_by = (select auth.uid())
    and status = 'pending'
    and paymob_transaction_id is null
  );
-- Status changes come only from verified Paymob callbacks (service role).

create table public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('transaction', 'subscription')),
  event text not null,
  external_key text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  constraint subscription_events_dedupe unique (source, external_key)
);

alter table public.subscription_events enable row level security;
create policy "super admins can view payment events"
  on public.subscription_events for select to authenticated
  using ((select private.current_staff_role()) = 'super_admin');
