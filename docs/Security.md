# Security

This document covers the security-relevant work done in Phase 2.1 — environment validation,
HTTP security headers, and the RBAC hardening — plus an honest list of what remains out of
scope for this phase.

## Environment variable validation

`src/lib/env.ts` centralizes and validates the two public Supabase environment variables with
Zod:

- `NEXT_PUBLIC_SUPABASE_URL` (must be a valid URL)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (must be a non-empty string)

If either is missing or invalid, the module throws at import time with a descriptive error
listing exactly which variable is missing/invalid and a pointer to check `.env.local` or the
deployment environment's configuration — failing fast at startup instead of surfacing a
confusing runtime error deep in a Supabase client call. `src/lib/supabase/server.ts` (and the
browser client) import `env.supabaseUrl` / `env.supabasePublishableKey` from this module rather
than reading `process.env.NEXT_PUBLIC_SUPABASE_URL!` directly, which replaces three previously
separate non-null-assertion call sites with one validated source of truth.

Only `NEXT_PUBLIC_*` variables belong in `src/lib/env.ts`, because it's imported by
`src/lib/supabase/client.ts`, which runs in the browser. Server-only secrets — e.g.
`SUPABASE_SECRET_KEY`, used by `scripts/seed-auth-users.ts` — must never be added to this
schema, since anything validated there is safe to assume is bundled client-side.

## HTTP security headers

`next.config.ts` adds a `headers()` function that applies the following headers to every route
(`source: "/(.*)"`):

| Header | Value |
| --- | --- |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |
| `Content-Security-Policy` | see below |

The Content-Security-Policy is assembled from:

```
default-src 'self'
script-src 'self' 'unsafe-inline'[ 'unsafe-eval' in development only]
style-src 'self' 'unsafe-inline'
img-src 'self' data: https://*.supabase.co
font-src 'self' data:
connect-src 'self' https://*.supabase.co wss://*.supabase.co
frame-ancestors 'none'
base-uri 'self'
object-src 'none'
```

Notes on the CSP, per the comment in `next.config.ts`:

- `'unsafe-inline'` on `script-src` is required for Next.js hydration.
- `'unsafe-eval'` is added to `script-src` only when `NODE_ENV !== "production"`, because
  Turbopack's dev-mode HMR needs it; production builds do not get `'unsafe-eval'`.
- `img-src`, `connect-src` (including the `wss://` variant for realtime) allow `*.supabase.co`
  because Supabase Auth/REST/Storage/Realtime all live under that domain.
- `frame-ancestors 'none'` and `X-Frame-Options: DENY` both prevent the app from being framed
  (clickjacking protection); `object-src 'none'` blocks `<object>`/`<embed>` content entirely.

## RBAC as a security fix

The RBAC work in this phase (see [RBAC.md](./RBAC.md)) is not purely an authorization feature —
it closes a genuine access-control gap. Before this phase:

- **Application layer**: no patient server action (`createPatient`, `updatePatient`,
  `archivePatient`, `restorePatient`, `deletePatient`, `recordPatientFile`,
  `deletePatientFile`) checked the caller's role at all beyond confirming they were signed in
  and belonged to a clinic. Any authenticated staff member — a receptionist, an assistant —
  could call `deletePatient` or `archivePatient` on any patient in their clinic.
- **Database layer**: the RLS policy on `patients` (and `patient_clinical_info`/
  `patient_files`) was a single `for all` policy that checked only clinic tenancy
  (`clinic_id = current_clinic_id()`), not role. So even a hardened server action would not
  have been backstopped by the database if it had a bug — the RLS policy itself permitted any
  clinic staff member to perform any write.

This was a **Critical**-severity finding from the architectural audit that preceded Phase 2.1:
any authenticated staff member, regardless of role, could delete or archive any patient
record, at both layers. The 0005 migration's split select/insert/update/delete policies (gated
by `private.has_permission(key)` in addition to the existing clinic-tenancy check) and the
`ensurePermission()` calls added to every patient server action close this gap at both layers
simultaneously. See RBAC.md for exactly which permission gates which policy/action.

## Clinic sign-up is open

Any clinic can create its own account (`signUpClinic()` in `src/lib/onboarding/actions.ts`), by
the owner's decision. The email address is confirmed with an emailed code once
`DENTRA_EMAIL_CONFIRMATION=enabled` is set (see below); until then someone could register an address
that isn't theirs, or mistype their own. What limits abuse:

- a hidden field that only automated sign-ups fill in;
- 10 accounts an hour per network (in memory, per server process; the address comes from a header
  a determined attacker can fake);
- 50 new clinics a day in total, counted in the database.

`DENTRA_PUBLIC_SIGNUP=closed` stops sign-up at once.

Supabase's own public sign-up endpoint is also open on the live project (checked 2027-01-01). An
account made there has no staff profile and sees nothing, but the app doesn't need it: turn off
"Allow new users to sign up" in Supabase's Auth settings.

## Emailed codes

`src/lib/auth/codes.ts` and migration 0052, used for a forgotten password and for confirming an
email at sign-up.

- 6 digits, 10 minutes, one use, 5 wrong tries. One code a minute, 5 an hour and 10 a day per email.
- Emails and codes are stored only as HMACs keyed with the server's secret.
- A code works only with the request id held by the browser that asked, so a stranger can't use up
  someone's tries. A stranger can still use up an address's hourly or daily codes.
- The forgotten-password answer is the same for unknown emails; the lookup and the email happen after
  the response. At sign-up an address that already has an account gets a note instead of a code.

Email goes through Dentra's own mailbox at Hostinger over SMTP (`src/lib/mail/send.ts`; 100 messages
a day on the free plan, which ends on 2028-01-01). Order for switching it on:

1. apply migration 0052 to the live database;
2. set `DENTRA_MAIL_USER` (the mailbox's address) and `DENTRA_MAIL_PASSWORD`. Until both are set,
   "Forgot password?" tells people who can help them instead of promising an email;
3. reset one real password to prove that email arrives;
4. only then set `DENTRA_EMAIL_CONFIRMATION=enabled`.

## Sign-in limits

`src/lib/auth/throttle.ts`, per 15 minutes: 8 tries at one account from one network, 30 at one account
from anywhere, 60 from one network. A browser that signed in to the account before has its own
allowance of 10, so strangers' guesses can't lock the owner out of it. Counted in the database (0052)
and in memory; in memory only while 0052 isn't applied.

This covers Dentra's own sign-in form. Someone calling Supabase's sign-in API directly meets only
Supabase's per-address limits. Dentra's sign-ins all reach Supabase from the server's address, so
those limits are shared by every clinic: watch for "too many attempts" reports as clinics are added.

## Branches

A clinic is one tenant; its branches live inside it. `staff_profiles.branch_id` ties a person to
one branch (null = every branch, always so for admins). Migration 0051 enforces it in the database
with restrictive RLS policies, on top of the clinic and permission policies: patients (registered
or booked in the branch), appointments, invoices, payments, clinical records and patient files.
`src/test/db/staff-branches.db.test.ts` proves it, and fails when a new patient-linked table has
no branch rule. Shared by the whole clinic on purpose: services and prices, insurance companies,
stock, and colleagues' names.

## Accounts made by a manager

Staff and doctors get a temporary password, shown to the manager once and never stored. Every
action that touches another account through the Admin API, which ignores RLS, first looks the
target up in the caller's own clinic.

## Tenant isolation tests

`src/test/db/tenant-isolation.db.test.ts` proves, against the real migrations, that RLS keeps
clinics apart. It needs no Docker: `src/test/db/harness.ts` boots an in-process Postgres
([PGlite](https://pglite.dev)), applies a minimal Supabase stand-in (`supabase-stub.sql`: API
roles, `auth.uid()`, the storage schema) and then every file in `supabase/migrations` in order,
and impersonates users exactly the way PostgREST does (`set local role authenticated` + the JWT
`sub` claim, rolled back after each check).

What it asserts:

- every table with a `clinic_id` column has RLS enabled;
- an admin, a doctor and a receptionist of clinic A each see **zero** rows of clinic B in **every**
  clinic-scoped table (the list is discovered from the schema, so new tables are covered
  automatically);
- clinic A can't insert into, update, delete from, or move a patient into clinic B;
- clinic A can't list or upload objects in clinic B's `patient-files` storage folder;
- `search_patients()` only returns the caller's clinic;
- a signed-in user with no staff profile sees nothing at all.

It runs as part of `npm test` (`migrations.db.test.ts` also guarantees every migration still
applies cleanly from scratch). A deliberately leaky policy makes it fail and name the table.

## SECURITY DEFINER functions

Every `SECURITY DEFINER` function runs as its owner and bypasses RLS, and anything in `public` is
callable over PostgREST as `/rest/v1/rpc/<name>` — Supabase grants `EXECUTE` on it to `anon`,
`authenticated` and `service_role` by default. Audit (migration `0043_lock_down_definer_functions.sql`):

| Function | Caller check in body | Who may execute now |
| --- | --- | --- |
| `claim_scheduler_run`, `finish_scheduler_run` | none | `service_role` only (scheduler route) |
| `recalculate_invoice_totals` | none | `service_role` only (the invoice trigger calls it as owner) |
| `create_notification` | clinic match + recipients in clinic | signed-in staff |
| `run_doctor_settlement`, `resolve_compensation_entry` | `compensation.manage` + clinic match | signed-in staff |
| `current_permissions`, `private.*` helpers | scoped to `auth.uid()` | signed-in staff |
| trigger functions | n/a — can't be called directly | unchanged |

All of them pin `search_path = ''`. `src/test/db/definer-functions.db.test.ts` enforces this:
no definer function without a pinned `search_path`, none executable by `anon`, the three above
service-role only, the invoice trigger still works, and the guarded functions refuse another
clinic's data. Any new definer function must keep these tests green.

> Migration `0043` must be applied to the live Supabase project (`npm run db:push`) before it
> protects production.

## Scheduler trigger

`/api/scheduler/run` runs the time-based jobs (appointment reminders, recall generation,
low-stock alerts). It never runs unless one of these is configured:

- **Hostinger cron (GET):** a cron job on the hosting account runs `~/dentra-daily-job.sh` daily at
  05:00 UTC (07:00–08:00 Cairo). The script reads `CRON_SECRET` from the site's own environment file
  and sends `Authorization: Bearer <CRON_SECRET>`; the GET handler only accepts that secret.
- **Manual / external cron (POST):** `Authorization: Bearer <DENTRA_SCHEDULER_SECRET>`, with an
  optional `{ "job": "<name>" }` body to run a single job.

Both fail closed (503) when their secret isn't set, compare in constant time, and don't accept
each other's secret (`route.test.ts`). The run lock (`claim_scheduler_run`) is service-role only
(see above), so nobody can block a run from outside.

> To turn it on in production: add `CRON_SECRET` (a long random value) to the site's
> environment variables in Hostinger and redeploy. Until then the cron call gets a 503 and nothing runs.

## Out of scope for this phase

To be direct about what Phase 2.1 does *not* cover, so it isn't mistaken for a comprehensive
security pass:

- **No centralized error/monitoring service.** Errors from Supabase calls are logged with
  `console.error` at the call site (see the patient server actions); there is no Sentry (or
  equivalent) integration, so failures are only visible in server logs.
- **`patient_medical_alerts` write policies are unchanged.** The 0005 migration leaves the
  original single `for all` clinic-tenancy-only policy in place for this table, because no
  write path exists for it yet (no server action inserts/updates/deletes medical alerts) — read
  access is what's actually exercised today. When a write path is added, it should get the same
  select/insert/update/delete + permission-gated treatment the other patient tables received.

None of these are regressions introduced by Phase 2.1 — they were out of scope before this
phase too — but they're worth tracking explicitly rather than leaving as implicit gaps.
