import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, createMigratedDatabase } from "./harness";

/** 0051: staff tied to a branch see that branch only; admins and all-branch staff see everything. */

const id = (n: string) => `eeeeeeee-0000-0000-0000-${n.padStart(12, "0")}`;
const CLINIC = id("1");
const OTHER_CLINIC = id("2");
const ADMIN = id("a1");
const RECEPTION_A = id("a2");
const RECEPTION_B = id("a3");
const ACCOUNT_A = id("a4");
const DOCTOR_ALL = id("d1");
const DOCTOR_B = id("d2");
const PATIENT_A = id("e1");
const PATIENT_B = id("e2");

let db: PGlite;
let A: string;
let B: string;
let invoiceA: string;
let invoiceB: string;
let appointmentB: string;
let visitType: string;

const one = async <T,>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];

beforeAll(async () => {
  db = await createMigratedDatabase();
  await db.query("insert into public.clinics (id, name, slug) values ($1, 'Main', 'main-x'), ($2, 'Other', 'other-x')", [CLINIC, OTHER_CLINIC]);
  A = (await one<{ id: string }>("select id from public.branches where clinic_id = $1", [CLINIC])).id;
  B = (await one<{ id: string }>("insert into public.branches (clinic_id, name) values ($1, 'B') returning id", [CLINIC])).id;
  for (const [staff, role, branch] of [
    [ADMIN, "admin", null],
    [RECEPTION_A, "reception", A],
    [RECEPTION_B, "reception", B],
    [ACCOUNT_A, "accounting", A],
    [DOCTOR_ALL, "doctor", null],
    [DOCTOR_B, "doctor", B],
  ]) {
    await db.query("insert into auth.users (id, email) values ($1, $2)", [staff, `${staff}@test.test`]);
    await db.query(
      "insert into public.staff_profiles (id, clinic_id, full_name, role, branch_id) values ($1, $2, 'Staff', $3::public.staff_role, $4)",
      [staff, CLINIC, role, branch],
    );
  }
  visitType = (await one<{ id: string }>("insert into public.visit_types (clinic_id, name) values ($1, 'V') returning id", [CLINIC])).id;
  for (const [patient, branch, n] of [
    [PATIENT_A, A, 1],
    [PATIENT_B, B, 2],
  ] as const) {
    await db.query(
      "insert into public.patients (id, clinic_id, first_name, last_name, branch_id) values ($1, $2, 'P', $3, $4)",
      [patient, CLINIC, `N${n}`, branch],
    );
    await db.query("insert into public.patient_clinical_info (patient_id, clinic_id) values ($1, $2) on conflict do nothing", [patient, CLINIC]);
    await db.query("insert into public.patient_medical_alerts (patient_id, clinic_id, label, severity) select $1, $2, 'x', min(e)::text::public.alert_severity from unnest(enum_range(null::public.alert_severity)) e", [patient, CLINIC]).catch(async () => {
      await db.query("insert into public.patient_medical_alerts (patient_id, clinic_id, label) values ($1, $2, 'x')", [patient, CLINIC]);
    });
    await db.query("insert into public.audit_log (clinic_id, actor_id, action, entity_type, entity_id) values ($1, $2, 'patient.created', 'patient', $3)", [CLINIC, ADMIN, patient]);
    await db.query("insert into storage.objects (bucket_id, name) values ('patient-files', $1)", [`${CLINIC}/${patient}/xray.png`]);
    const appointment = (
      await one<{ id: string }>(
        `insert into public.appointments (clinic_id, branch_id, patient_id, doctor_id, visit_type_id, scheduled_start, scheduled_end)
         values ($1, $2, $3, $4, $5, now() + ($6 || ' days')::interval, now() + ($6 || ' days')::interval + interval '30 minutes') returning id`,
        [CLINIC, branch, patient, DOCTOR_ALL, visitType, String(n)],
      )
    ).id;
    const invoice = (
      await one<{ id: string }>(
        "insert into public.invoices (clinic_id, patient_id, appointment_id, status) values ($1, $2, $3, 'unpaid') returning id",
        [CLINIC, patient, appointment],
      )
    ).id;
    await db.query("insert into public.invoice_items (clinic_id, invoice_id, description, quantity, unit_price, visit_type_id) values ($1, $2, 'x', 1, 100, $3)", [CLINIC, invoice, visitType]);
    await db.query("insert into public.payments (clinic_id, invoice_id, amount, method, created_by) values ($1, $2, 50, 'cash', $3)", [CLINIC, invoice, ADMIN]);
    if (branch === A) invoiceA = invoice;
    else [invoiceB, appointmentB] = [invoice, appointment];
  }
}, 120_000);

afterAll(async () => {
  await db?.close();
});

const ids = (user: string, sql: string, params: unknown[] = []) =>
  asUser(db, user, async (tx) => (await tx.query<{ id: string }>(sql, params)).rows.map((r) => r.id));

describe("reading", () => {
  it.each([
    ["branches", "id", () => [A]],
    ["patients", "id", () => [PATIENT_A]],
    ["appointments", "patient_id", () => [PATIENT_A]],
    ["patient_clinical_info", "patient_id", () => [PATIENT_A]],
    ["patient_medical_alerts", "patient_id", () => [PATIENT_A]],
  ])("reception in branch A only reads branch A's %s", async (table, column, expected) => {
    expect(await ids(RECEPTION_A, `select ${column} as id from public.${table}`)).toEqual(expected());
    expect(await ids(ADMIN, `select ${column} as id from public.${table}`)).toHaveLength(2);
    expect(await ids(DOCTOR_ALL, `select ${column} as id from public.${table}`)).toHaveLength(2);
  });

  it("no table shows branch A's accountant or reception anything of branch B", async () => {
    // Every table that points at a patient, appointment or invoice, found from
    // the schema: a new one without a branch rule fails here.
    const columns: Record<string, string> = { patient_id: PATIENT_B, appointment_id: appointmentB, invoice_id: invoiceB };
    const { rows } = await db.query<{ t: string; c: string }>(
      `select c.table_name as t, c.column_name as c from information_schema.columns c
       join information_schema.tables b using (table_schema, table_name)
       where c.table_schema = 'public' and b.table_type = 'BASE TABLE' and c.column_name = any($1)`,
      [Object.keys(columns)],
    );
    expect(rows.length).toBeGreaterThan(15);
    const leaks: string[] = [];
    let checkable = 0;
    for (const { t, c } of rows) {
      const { n } = await one<{ n: number }>(`select count(*)::int as n from public.${t} where ${c} = $1`, [columns[c]]);
      if (n > 0) checkable += 1;
      const policy = await one<{ n: number }>(
        "select count(*)::int as n from pg_policies where schemaname = 'public' and tablename = $1 and permissive = 'RESTRICTIVE' and cmd in ('ALL', 'SELECT')",
        [t],
      );
      if (policy.n === 0) leaks.push(`${t}: no branch rule`);
      for (const user of [RECEPTION_A, ACCOUNT_A]) {
        if ((await ids(user, `select 1 as id from public.${t} where ${c} = $1`, [columns[c]])).length > 0) leaks.push(`${t}.${c}`);
      }
    }
    expect(checkable).toBeGreaterThan(5);
    expect(leaks).toEqual([]);
  });

  it("money stays in the branch: invoices, payments and the revenue report", async () => {
    expect(await ids(ACCOUNT_A, "select id from public.invoices")).toEqual([invoiceA]);
    expect(await ids(ACCOUNT_A, "select invoice_id as id from public.payments")).toEqual([invoiceA]);
    const revenue = (user: string) =>
      asUser(db, user, async (tx) =>
        Number(
          (
            await tx.query<{ r: string }>(
              "select coalesce(sum(revenue), 0) as r from public.report_revenue_series(current_date - 2, current_date + 2, 'day')",
            )
          ).rows[0].r,
        ),
      );
    expect(await revenue(ACCOUNT_A)).toBe(50);
    expect(await revenue(ADMIN)).toBe(100);
  });

  it("search, files and the activity log stay in the branch", async () => {
    expect(await ids(RECEPTION_A, "select id from public.search_patients()")).toEqual([PATIENT_A]);
    expect(await ids(RECEPTION_A, "select name as id from storage.objects")).toEqual([`${CLINIC}/${PATIENT_A}/xray.png`]);
    expect(await ids(RECEPTION_A, "select entity_id as id from public.audit_log where entity_type = 'patient'")).toEqual([PATIENT_A]);
  });
});

describe("writing", () => {
  it("puts what branch staff add in their own branch", async () => {
    const branch = await asUser(db, RECEPTION_B, async (tx) => {
      const patient = (
        await tx.query<{ id: string; branch_id: string }>(
          "insert into public.patients (clinic_id, first_name, last_name) values ($1, 'New', 'One') returning id, branch_id",
          [CLINIC],
        )
      ).rows[0];
      const visit = (
        await tx.query<{ branch_id: string }>(
          `insert into public.appointments (clinic_id, patient_id, doctor_id, visit_type_id, scheduled_start, scheduled_end)
           values ($1, $2, $3, $4, now() + interval '9 days', now() + interval '9 days 30 minutes') returning branch_id`,
          [CLINIC, patient.id, DOCTOR_ALL, visitType],
        )
      ).rows[0];
      return [patient.branch_id, visit.branch_id];
    });
    expect(branch).toEqual([B, B]);
  });

  it("refuses booking into, moving to, or touching another branch", async () => {
    await expect(
      asUser(db, RECEPTION_A, (tx) =>
        tx.query(
          `insert into public.appointments (clinic_id, branch_id, patient_id, doctor_id, visit_type_id, scheduled_start, scheduled_end)
           values ($1, $2, $3, $4, $5, now() + interval '8 days', now() + interval '8 days 30 minutes')`,
          [CLINIC, B, PATIENT_A, DOCTOR_ALL, visitType],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
    expect(
      await asUser(db, RECEPTION_A, async (tx) => (await tx.query("update public.patients set first_name = 'X' where id = $1", [PATIENT_B])).affectedRows),
    ).toBe(0);
    await expect(
      asUser(db, RECEPTION_A, (tx) =>
        tx.query("insert into storage.objects (bucket_id, name) values ('patient-files', $1)", [`${CLINIC}/${PATIENT_B}/new.png`]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("shows a patient in the second branch once the manager books them there", async () => {
    const seen = await asUser(db, ADMIN, async (tx) => {
      await tx.query(
        `insert into public.appointments (clinic_id, branch_id, patient_id, doctor_id, visit_type_id, scheduled_start, scheduled_end)
         values ($1, $2, $3, $4, $5, now() + interval '7 days', now() + interval '7 days 30 minutes')`,
        [CLINIC, A, PATIENT_B, DOCTOR_ALL, visitType],
      );
      await tx.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [
        RECEPTION_A,
        JSON.stringify({ sub: RECEPTION_A, role: "authenticated" }),
      ]);
      return (await tx.query<{ id: string }>("select id from public.patients order by id")).rows.map((r) => r.id);
    });
    expect(seen).toEqual([PATIENT_A, PATIENT_B]);
  });

  it("keeps settlements for people who see every branch", async () => {
    await expect(
      asUser(db, ACCOUNT_A, (tx) =>
        tx.query("insert into public.doctor_settlements (clinic_id, doctor_id, period_start, period_end) values ($1, $2, current_date - 1, current_date)", [CLINIC, DOCTOR_ALL]),
      ),
    ).rejects.toThrow();
  });
});

describe("who can be in which branch", () => {
  it("never ties an admin to a branch, or anyone to another clinic's branch", async () => {
    await expect(db.query("update public.staff_profiles set branch_id = $1 where id = $2", [A, ADMIN])).rejects.toThrow(/admin_all_branches/);
    const other = (await one<{ id: string }>("select id from public.branches where clinic_id = $1", [OTHER_CLINIC])).id;
    await expect(db.query("update public.staff_profiles set branch_id = $1 where id = $2", [other, RECEPTION_A])).rejects.toThrow(/branch_fkey/);
  });

  it("doesn't let branch staff move themselves", async () => {
    const changed = await asUser(db, RECEPTION_A, async (tx) =>
      (await tx.query("update public.staff_profiles set branch_id = null where id = $1", [RECEPTION_A])).affectedRows,
    );
    expect(changed).toBe(0);
  });
});

describe("notifications", () => {
  it("reach only staff who can open what they're about", async () => {
    const recipients = await asUser(db, ADMIN, async (tx) => {
      const nid = (
        await tx.query<{ n: string }>(
          `select public.create_notification($1, 'appointments.reminder', type, priority, 'Reminder', $2::uuid[], null, 'appointment', $3) as n
           from (select default_type::text as type, default_priority::text as priority from public.notification_sources where key = 'appointments.reminder') s`,
          [CLINIC, [ADMIN, RECEPTION_A, RECEPTION_B, DOCTOR_B], appointmentB],
        )
      ).rows[0].n;
      await tx.query("reset role");
      return (await tx.query<{ staff_id: string }>("select staff_id from public.notification_recipients where notification_id = $1 order by 1", [nid])).rows.map((r) => r.staff_id);
    });
    expect(recipients).toEqual([ADMIN, RECEPTION_B, DOCTOR_B]);
  });
});
