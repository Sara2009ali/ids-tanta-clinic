import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, createMigratedDatabase } from "./harness";

/**
 * SECURITY DEFINER functions run as their owner and skip RLS, and every
 * one in `public` is reachable over PostgREST (/rest/v1/rpc/<name>).
 * These tests pin down who may call them (0043_lock_down_definer_functions)
 * and that the guarded ones refuse cross-clinic calls.
 */

const CLINIC_A = "aaaaaaaa-0000-0000-0000-000000000001";
const CLINIC_B = "bbbbbbbb-0000-0000-0000-000000000001";
const ADMIN_A = "aaaaaaaa-0000-0000-0000-0000000000a1";
const ADMIN_B = "bbbbbbbb-0000-0000-0000-0000000000a1";
const DOCTOR_B = "bbbbbbbb-0000-0000-0000-0000000000d1";
const PATIENT_A = "aaaaaaaa-0000-0000-0000-0000000000f1";
const INVOICE_A = "aaaaaaaa-0000-0000-0000-0000000000b1";

/** Callable only with the service-role key, never by anon or signed-in staff. */
const SERVICE_ROLE_ONLY = [
  "claim_scheduler_run(integer)",
  "finish_scheduler_run(uuid,text,jsonb)",
  "recalculate_invoice_totals(uuid)",
  "issue_auth_code(text,text,text)",
  "check_auth_code(uuid,text,text,text,boolean)",
  "take_auth_limit(text,integer,integer)",
  "clear_auth_limits(text[])",
  "find_login_user(text)",
];

let db: PGlite;

async function canExecute(role: string, signature: string): Promise<boolean> {
  const { rows } = await db.query<{ ok: boolean }>(
    "select has_function_privilege($1, $2::regprocedure, 'execute') as ok",
    [role, `public.${signature}`],
  );
  return rows[0].ok;
}

beforeAll(async () => {
  db = await createMigratedDatabase();
  for (const [clinicId, slug, staff] of [
    [CLINIC_A, "clinic-a", [[ADMIN_A, "admin"]]],
    [CLINIC_B, "clinic-b", [[ADMIN_B, "admin"], [DOCTOR_B, "doctor"]]],
  ] as const) {
    await db.query("insert into public.clinics (id, name, slug) values ($1, $2, $2)", [clinicId, slug]);
    for (const [id, role] of staff) {
      await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${role}@${slug}.test`]);
      await db.query(
        "insert into public.staff_profiles (id, clinic_id, full_name, role) values ($1, $2, $3, $4::public.staff_role)",
        [id, clinicId, `${role} ${slug}`, role],
      );
    }
  }
  await db.query("insert into public.patients (id, clinic_id, first_name) values ($1, $2, 'Test')", [
    PATIENT_A,
    CLINIC_A,
  ]);
  await db.query("insert into public.invoices (id, clinic_id, patient_id, status) values ($1, $2, $3, 'unpaid')", [
    INVOICE_A,
    CLINIC_A,
    PATIENT_A,
  ]);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("SECURITY DEFINER functions", () => {
  it("all pin search_path, so a caller can't shadow objects they reference", async () => {
    const { rows } = await db.query<{ fn: string }>(
      `select n.nspname || '.' || p.proname as fn
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where p.prosecdef and n.nspname in ('public', 'private')
         and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`,
    );
    expect(rows.map((row) => row.fn)).toEqual([]);
  });

  it("anon can't execute any directly-callable definer function", async () => {
    const { rows } = await db.query<{ fn: string }>(
      `select n.nspname || '.' || p.proname as fn
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where p.prosecdef and n.nspname = 'public'
         and p.prorettype <> 'trigger'::regtype
         and has_function_privilege('anon', p.oid, 'execute')`,
    );
    expect(rows.map((row) => row.fn)).toEqual([]);
  });

  for (const signature of SERVICE_ROLE_ONLY) {
    it(`${signature} is service-role only`, async () => {
      expect(await canExecute("anon", signature)).toBe(false);
      expect(await canExecute("authenticated", signature)).toBe(false);
      expect(await canExecute("service_role", signature)).toBe(true);
    });
  }

  it("signed-in staff can't claim a scheduler run (would silently stop reminders)", async () => {
    await expect(asUser(db, ADMIN_A, (tx) => tx.query("select public.claim_scheduler_run()"))).rejects.toThrow(
      /permission denied/i,
    );
  });

  it("the invoice trigger still recalculates totals after the lockdown", async () => {
    const paid = await asUser(db, ADMIN_A, async (tx) => {
      await tx.query(
        "insert into public.payments (clinic_id, invoice_id, amount, method) values ($1, $2, 50, 'cash')",
        [CLINIC_A, INVOICE_A],
      );
      const { rows } = await tx.query<{ paid_amount: string }>(
        "select paid_amount from public.invoices where id = $1",
        [INVOICE_A],
      );
      return Number(rows[0].paid_amount);
    });
    expect(paid).toBe(50);
  });

  it("create_notification refuses to write into another clinic", async () => {
    await expect(
      asUser(db, ADMIN_A, (tx) =>
        tx.query("select public.create_notification($1, 'system', 'test', 'normal', 'hi', $2::uuid[])", [
          CLINIC_B,
          [ADMIN_B],
        ]),
      ),
    ).rejects.toThrow(/clinic mismatch/i);
  });

  it("run_doctor_settlement refuses a doctor from another clinic", async () => {
    await expect(
      asUser(db, ADMIN_A, (tx) =>
        tx.query("select public.run_doctor_settlement($1, '2026-01-01', '2026-02-01')", [DOCTOR_B]),
      ),
    ).rejects.toThrow(/not found in this clinic|insufficient permission/i);
  });
});
