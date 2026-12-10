-- Security audit: tighten EXECUTE on SECURITY DEFINER functions.
--
-- Supabase grants EXECUTE on every function in `public` to anon,
-- authenticated and service_role by default, and every function here is
-- reachable over PostgREST as /rest/v1/rpc/<name>. All of them already pin
-- search_path = '', but three had no caller check of their own:
--
-- * claim_scheduler_run / finish_scheduler_run (0039): only the scheduler
--   route calls them, through the service-role client. Callable by anyone
--   (even signed-out), a caller could insert a 'running' row and make every
--   real cron run skip — silently stopping appointment reminders, recalls
--   and low-stock alerts — or rewrite run results.
-- * recalculate_invoice_totals (0011/0012): only ever called by the
--   trigger_recalculate_invoice_totals() trigger (itself SECURITY DEFINER,
--   so it calls this as the owner). Directly callable, anyone could force
--   a write to any clinic's invoice by id.
--
-- The guarded functions (create_notification, run_doctor_settlement,
-- resolve_compensation_entry, search_patients, current_permissions) stay
-- available to signed-in staff — their bodies check clinic/permission —
-- but have no business being callable by anon, so that grant goes too.
--
-- Trigger functions are untouched: Postgres refuses to call them directly,
-- and EXECUTE isn't checked when a trigger fires.

-- Service-role only.
revoke all on function public.claim_scheduler_run(integer) from public, anon, authenticated;
revoke all on function public.finish_scheduler_run(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.claim_scheduler_run(integer) to service_role;
grant execute on function public.finish_scheduler_run(uuid, text, jsonb) to service_role;

-- Internal only (called from the invoice trigger as the function owner).
revoke all on function public.recalculate_invoice_totals(uuid) from public, anon, authenticated;
grant execute on function public.recalculate_invoice_totals(uuid) to service_role;

-- Signed-in staff only (each body enforces clinic + permission checks).
revoke execute on function public.create_notification(
  uuid, text, text, text, text, uuid[], text, text, uuid, boolean, text, text, uuid, text
) from anon;
revoke execute on function public.run_doctor_settlement(uuid, date, date) from anon;
revoke execute on function public.resolve_compensation_entry(uuid) from anon;
revoke execute on function public.current_permissions() from anon;
revoke execute on function public.search_patients(
  text, text, public.patient_status, uuid, text, text, integer, integer
) from anon;
