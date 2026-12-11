import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, createMigratedDatabase } from "./harness";

/** replace_invoice_installments (0044): runs as the caller, under RLS. */

const CLINIC_A = "aaaaaaaa-0000-0000-0000-000000000001";
const CLINIC_B = "bbbbbbbb-0000-0000-0000-000000000001";
const ADMIN_A = "aaaaaaaa-0000-0000-0000-0000000000a1";
const ASSISTANT_A = "aaaaaaaa-0000-0000-0000-0000000000d1";
const ADMIN_B = "bbbbbbbb-0000-0000-0000-0000000000a1";
const INVOICE_A = "aaaaaaaa-0000-0000-0000-0000000000b1";
const INVOICE_B = "bbbbbbbb-0000-0000-0000-0000000000b1";
const DRAFT_A = "aaaaaaaa-0000-0000-0000-0000000000b2";

let db: PGlite;

async function seed(clinicId: string, slug: string, staff: Array<[string, string]>, invoiceId: string) {
  await db.query("insert into public.clinics (id, name, slug) values ($1, $2, $2)", [clinicId, slug]);
  for (const [id, role] of staff) {
    await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${role}@${slug}.test`]);
    await db.query(
      "insert into public.staff_profiles (id, clinic_id, full_name, role) values ($1, $2, $3, $4::public.staff_role)",
      [id, clinicId, `${role} ${slug}`, role],
    );
  }
  const { rows } = await db.query<{ id: string }>(
    "insert into public.patients (clinic_id, first_name, last_name) values ($1, 'Test', $2) returning id",
    [clinicId, slug],
  );
  await db.query(
    "insert into public.invoices (id, clinic_id, patient_id, status, total, balance_due) values ($1, $2, $3, 'unpaid', 6000, 6000)",
    [invoiceId, clinicId, rows[0].id],
  );
  return rows[0].id;
}

const plan = JSON.stringify([
  { due_date: "2027-03-01", amount: 2000 },
  { due_date: "2027-01-01", amount: 2000 },
  { due_date: "2027-02-01", amount: 2000 },
]);

beforeAll(async () => {
  db = await createMigratedDatabase();
  const patientA = await seed(CLINIC_A, "clinic-a", [[ADMIN_A, "admin"], [ASSISTANT_A, "assistant"]], INVOICE_A);
  await seed(CLINIC_B, "clinic-b", [[ADMIN_B, "admin"]], INVOICE_B);
  await db.query(
    "insert into public.invoices (id, clinic_id, patient_id, status, total) values ($1, $2, $3, 'draft', 6000)",
    [DRAFT_A, CLINIC_A, patientA],
  );
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("invoice installments", () => {
  it("saves a plan in due-date order, numbered 1..n, created by the caller", async () => {
    const rows = await asUser(db, ADMIN_A, async (tx) => {
      await tx.query("select public.replace_invoice_installments($1, $2::jsonb)", [INVOICE_A, plan]);
      return (
        await tx.query<{ sequence: number; due_date: string; created_by: string; clinic_id: string }>(
          "select sequence, due_date::text, created_by, clinic_id from public.invoice_installments where invoice_id = $1 order by sequence",
          [INVOICE_A],
        )
      ).rows;
    });
    expect(rows.map((r) => [r.sequence, r.due_date])).toEqual([
      [1, "2027-01-01"],
      [2, "2027-02-01"],
      [3, "2027-03-01"],
    ]);
    expect(rows.every((r) => r.created_by === ADMIN_A && r.clinic_id === CLINIC_A)).toBe(true);
  });

  it("replaces the old plan instead of adding to it", async () => {
    const count = await asUser(db, ADMIN_A, async (tx) => {
      await tx.query("select public.replace_invoice_installments($1, $2::jsonb)", [
        INVOICE_A,
        JSON.stringify([{ due_date: "2027-01-01", amount: 6000 }]),
      ]);
      return (await tx.query<{ n: number }>("select count(*)::int as n from public.invoice_installments where invoice_id = $1", [INVOICE_A])).rows[0].n;
    });
    expect(count).toBe(1);
  });

  it("rejects a plan that doesn't add up to the invoice total", async () => {
    await expect(
      asUser(db, ADMIN_A, (tx) =>
        tx.query("select public.replace_invoice_installments($1, $2::jsonb)", [
          INVOICE_A,
          JSON.stringify([{ due_date: "2027-01-01", amount: 100 }]),
        ]),
      ),
    ).rejects.toThrow(/add up to the invoice total/);
  });

  it("rejects a draft invoice", async () => {
    await expect(
      asUser(db, ADMIN_A, (tx) => tx.query("select public.replace_invoice_installments($1, $2::jsonb)", [DRAFT_A, plan])),
    ).rejects.toThrow(/issued, unpaid invoice/);
  });

  it("cannot touch another clinic's invoice", async () => {
    await expect(
      asUser(db, ADMIN_A, (tx) => tx.query("select public.replace_invoice_installments($1, $2::jsonb)", [INVOICE_B, plan])),
    ).rejects.toThrow(/invoice not found/);
  });

  it("staff without billing permissions (dental assistant) cannot change a plan", async () => {
    await expect(
      asUser(db, ASSISTANT_A, (tx) => tx.query("select public.replace_invoice_installments($1, $2::jsonb)", [INVOICE_A, plan])),
    ).rejects.toThrow(/invoice not found/);
  });
});
