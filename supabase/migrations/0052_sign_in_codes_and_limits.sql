-- Emailed 6-digit codes (forgotten password, confirming an email at sign-up)
-- and limits on sign-in tries.
--
-- Everything here is written and read only by the server with the
-- service-role key. Emails and codes arrive already hashed with a server
-- secret, so a copy of these tables gives away neither.

create table private.auth_codes (
  id uuid primary key default gen_random_uuid(),
  purpose text not null check (purpose in ('password_reset', 'signup')),
  email_hash text not null,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index auth_codes_email_idx on private.auth_codes (email_hash, purpose, created_at desc);
alter table private.auth_codes enable row level security;

create table private.auth_limits (
  key_hash text primary key,
  uses integer not null,
  window_ends_at timestamptz not null
);
alter table private.auth_limits enable row level security;

-- Saves a new code. Returns its id, or null when this email asked too often:
-- one a minute, 5 an hour, 10 a day. Counted for every address, with an
-- account or not, so the answer says nothing about who has one.
create or replace function public.issue_auth_code(p_purpose text, p_email_hash text, p_code_hash text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_minute integer;
  v_hour integer;
  v_day integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_purpose || p_email_hash, 0));
  delete from private.auth_codes where created_at < now() - interval '2 days';

  select count(*) filter (where created_at > now() - interval '1 minute'),
         count(*) filter (where created_at > now() - interval '1 hour'),
         count(*)
    into v_minute, v_hour, v_day
    from private.auth_codes
   where email_hash = p_email_hash and purpose = p_purpose and created_at > now() - interval '1 day';
  if v_minute >= 1 or v_hour >= 5 or v_day >= 10 then
    return null;
  end if;

  insert into private.auth_codes (purpose, email_hash, code_hash, expires_at)
  values (p_purpose, p_email_hash, p_code_hash, now() + interval '10 minutes')
  returning id into v_id;
  return v_id;
end;
$$;

-- True when the code is right, unused and in date. The id is known only to
-- the browser that asked, so nobody else can use up someone's 5 tries.
create or replace function public.check_auth_code(
  p_id uuid, p_purpose text, p_email_hash text, p_code_hash text, p_consume boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code private.auth_codes;
begin
  select * into v_code from private.auth_codes
   where id = p_id and purpose = p_purpose and email_hash = p_email_hash
     for update;
  if not found or v_code.used_at is not null or v_code.expires_at <= now() or v_code.attempts >= 5 then
    return false;
  end if;
  if v_code.code_hash <> p_code_hash then
    update private.auth_codes set attempts = attempts + 1 where id = p_id;
    return false;
  end if;
  if p_consume then
    update private.auth_codes set used_at = now() where id = p_id;
  end if;
  return true;
end;
$$;

-- Counts one use of a key; false once it passed p_max in the window.
create or replace function public.take_auth_limit(p_key_hash text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uses integer;
begin
  delete from private.auth_limits where window_ends_at < now() - interval '1 day';
  insert into private.auth_limits as l (key_hash, uses, window_ends_at)
  values (p_key_hash, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key_hash) do update
    set uses = case when l.window_ends_at <= now() then 1 else l.uses + 1 end,
        window_ends_at = case when l.window_ends_at <= now() then excluded.window_ends_at else l.window_ends_at end
  returning uses into v_uses;
  return v_uses <= p_max;
end;
$$;

create or replace function public.clear_auth_limits(p_key_hashes text[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.auth_limits where key_hash = any (p_key_hashes)
$$;

-- The account behind an email, for the server only.
create or replace function public.find_login_user(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users where lower(email) = lower(btrim(p_email)) limit 1
$$;

revoke all on function public.issue_auth_code(text, text, text) from public, anon, authenticated;
revoke all on function public.check_auth_code(uuid, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.take_auth_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.clear_auth_limits(text[]) from public, anon, authenticated;
revoke all on function public.find_login_user(text) from public, anon, authenticated;
grant execute on function public.issue_auth_code(text, text, text) to service_role;
grant execute on function public.check_auth_code(uuid, text, text, text, boolean) to service_role;
grant execute on function public.take_auth_limit(text, integer, integer) to service_role;
grant execute on function public.clear_auth_limits(text[]) to service_role;
grant execute on function public.find_login_user(text) to service_role;
