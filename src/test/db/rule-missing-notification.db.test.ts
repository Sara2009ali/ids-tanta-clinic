import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, createMigratedDatabase } from "./harness";

/** 0045: a payment with no matching compensation rate notifies compensation.manage holders again. */

const CLINIC = "cccccccc-0000-0000-0000-000000000001";
const ADMIN = "cccccccc-0000-0000-0000-0000000000a1";
const DOCTOR = "cccccccc-0000-0000-0000-0000000000d1";
const INVOICE = "cccccccc-0000-0000-0000-0000000000b1";

let db: PGlite;

beforeAll(async () => {
  db = await createMigratedDatabase();
  await db.query("insert into public.clinics (id, name, slug) values ($1, 'Clinic C', 'clinic-c')", [CLINIC]);
  for (const [id, role, roleKey, name] of [
    [ADMIN, "admin", "admin", "Admin C"],
    [DOCTOR, "doctor", "dentist", "Karim Youssef"],
  ]) {
    await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${role}@clinic-c.test`]);
    await db.query(
      `insert into public.staff_profiles (id, clinic_id, full_name, role, role_id)
       values ($1, $2, $3, $4::public.staff_role, (select id from public.roles where key = $5))`,
      [id, CLINIC, name, role, roleKey],
    );
  }
  const patient = (
    await db.query<{ id: string }>(
      "insert into public.patients (clinic_id, first_name, last_name) values ($1, 'Test', 'Patient') returning id",
      [CLINIC],
    )
  ).rows[0].id;
  const visitType = (
    await db.query<{ id: string }>(
      "insert into public.visit_types (clinic_id, name) values ($1, 'Root canal (no rate)') returning id",
      [CLINIC],
    )
  ).rows[0].id;
  const appointment = (
    await db.query<{ id: string }>(
      `insert into public.appointments (clinic_id, patient_id, doctor_id, visit_type_id, scheduled_start, scheduled_end)
       values ($1, $2, $3, $4, now(), now() + interval '30 minutes') returning id`,
      [CLINIC, patient, DOCTOR, visitType],
    )
  ).rows[0].id;
  await db.query(
    "insert into public.invoices (id, clinic_id, patient_id, appointment_id, status) values ($1, $2, $3, $4, 'unpaid')",
    [INVOICE, CLINIC, patient, appointment],
  );
  await db.query(
    `insert into public.invoice_items (clinic_id, invoice_id, description, unit_price, line_total, visit_type_id)
     values ($1, $2, 'Root canal', 1000, 1000, $3)`,
    [CLINIC, INVOICE, visitType],
  );
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("missing compensation rule notification", () => {
  it("records the unresolved entry and notifies the admin once, with the template's wording", async () => {
    const result = await asUser(db, ADMIN, async (tx) => {
      await tx.query(
        "insert into public.payments (clinic_id, invoice_id, amount, method, created_by) values ($1, $2, 500, 'cash', $3)",
        [CLINIC, INVOICE, ADMIN],
      );
      const unresolved = await tx.query("select 1 from public.doctor_earnings where entry_type = 'unresolved'");
      const notes = await tx.query<{ title: string; body: string; source: string; recipient: string }>(
        `select n.title, n.body, n.source, r.staff_id as recipient
         from public.notifications n join public.notification_recipients r on r.notification_id = n.id`,
      );
      return { unresolved: unresolved.rows.length, notes: notes.rows };
    });

    expect(result.unresolved).toBe(1);
    expect(result.notes).toEqual([
      {
        title: "Missing compensation rule",
        body: "A payment was recorded for Dr. Karim Youssef with no matching compensation rate. Add a rule to resolve it.",
        source: "compensation.rule_missing",
        recipient: ADMIN,
      },
    ]);
  });
});
