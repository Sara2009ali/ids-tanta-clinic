import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, createMigratedDatabase } from "./harness";

/** 0049: Dentra subscriptions — trial for new clinics, who can read/change what. */

const CLINIC = "eeeeeeee-0000-0000-0000-000000000001";
const OTHER_CLINIC = "eeeeeeee-0000-0000-0000-000000000002";
const ADMIN = "eeeeeeee-0000-0000-0000-0000000000a1";
const RECEPTION = "eeeeeeee-0000-0000-0000-0000000000a2";
const SUPER = "eeeeeeee-0000-0000-0000-0000000000f1";

let db: PGlite;
let plan: string;

beforeAll(async () => {
  db = await createMigratedDatabase();
  await db.query("insert into public.clinics (id, name, slug) values ($1, 'Smile', 'smile'), ($2, 'Other', 'other')", [
    CLINIC,
    OTHER_CLINIC,
  ]);
  for (const [id, role, roleKey, clinic] of [
    [ADMIN, "admin", "admin", CLINIC],
    [RECEPTION, "reception", "receptionist", CLINIC],
    [SUPER, "super_admin", "admin", null],
  ]) {
    await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@test.test`]);
    await db.query(
      `insert into public.staff_profiles (id, clinic_id, full_name, role, role_id)
       values ($1, $2, 'Staff', $3::public.staff_role, (select id from public.roles where key = $4))`,
      [id, clinic, role, roleKey],
    );
  }
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("subscriptions", () => {
  it("starts every new clinic on a trial of billing_settings.trial_days", async () => {
    const { rows } = await db.query<{ status: string; days: number }>(
      `select status, round(extract(epoch from trial_ends_at - now()) / 86400)::int as days
       from public.clinic_subscriptions where clinic_id = $1`,
      [CLINIC],
    );
    expect(rows).toEqual([{ status: "trialing", days: 14 }]);
  });

  it("only lets a super admin create plans; clinics see active plans only", async () => {
    plan = await asUser(db, SUPER, async (tx) =>
      (
        await tx.query<{ id: string }>(
          "insert into public.subscription_plans (name_en, name_ar, price_egp, frequency_days) values ('Monthly', 'شهري', 500, 30) returning id",
        )
      ).rows[0].id,
    );
    await asUser(db, SUPER, (tx) =>
      tx.query("insert into public.subscription_plans (name_en, name_ar, price_egp, frequency_days, is_active) values ('Old', 'قديم', 100, 30, false)"),
    );
    // Rolled back by asUser — commit them for the following tests.
    plan = (
      await db.query<{ id: string }>(
        "insert into public.subscription_plans (name_en, name_ar, price_egp, frequency_days) values ('Monthly', 'شهري', 500, 30) returning id",
      )
    ).rows[0].id;
    await db.query(
      "insert into public.subscription_plans (name_en, name_ar, price_egp, frequency_days, is_active) values ('Old', 'قديم', 100, 30, false)",
    );

    await expect(
      asUser(db, ADMIN, (tx) =>
        tx.query("insert into public.subscription_plans (name_en, name_ar, price_egp, frequency_days) values ('Free', 'مجاني', 1, 30)"),
      ),
    ).rejects.toThrow(/row-level security/);
    const seen = await asUser(db, ADMIN, async (tx) => (await tx.query<{ name_en: string }>("select name_en from public.subscription_plans where price_egp in (500, 100)")).rows);
    // Only this test's own plans (0050 also seeds placeholder plans): the inactive 'Old' one stays hidden.
    expect(seen).toEqual([{ name_en: "Monthly" }]);
  });

  it("refuses a frequency Paymob doesn't support", async () => {
    await expect(
      db.query("insert into public.subscription_plans (name_en, name_ar, price_egp, frequency_days) values ('Odd', 'غريب', 10, 5)"),
    ).rejects.toThrow(/check constraint/);
  });

  it("lets clinic staff read only their own subscription and never change it", async () => {
    const rows = await asUser(db, RECEPTION, async (tx) => (await tx.query("select clinic_id from public.clinic_subscriptions")).rows);
    expect(rows).toEqual([{ clinic_id: CLINIC }]);

    const updated = await asUser(db, ADMIN, async (tx) =>
      (await tx.query("update public.clinic_subscriptions set status = 'active' where clinic_id = $1", [CLINIC])).affectedRows,
    );
    expect(updated).toBe(0);
  });

  it("lets an admin start a pending checkout for their clinic only, and reception not at all", async () => {
    const insert = (who: string, clinic: string, status = "pending") =>
      asUser(db, who, (tx) =>
        tx.query(
          `insert into public.subscription_checkouts (clinic_id, plan_id, special_reference, amount_egp, created_by, status)
           values ($1, $2, $3, 500, $4, $5)`,
          [clinic, plan, `ref-${who}-${clinic}-${status}`, who, status],
        ),
      );
    await expect(insert(ADMIN, CLINIC)).resolves.toBeDefined();
    await expect(insert(ADMIN, OTHER_CLINIC)).rejects.toThrow(/row-level security/);
    await expect(insert(ADMIN, CLINIC, "paid")).rejects.toThrow(/row-level security/);
    await expect(insert(RECEPTION, CLINIC)).rejects.toThrow(/row-level security/);
  });

  it("keeps payment events visible to super admins only", async () => {
    await db.query(
      "insert into public.subscription_events (source, event, external_key, payload) values ('transaction', 'paid', 'tx-1', '{}')",
    );
    const asAdmin = await asUser(db, ADMIN, async (tx) => (await tx.query("select id from public.subscription_events")).rows.length);
    const asSuper = await asUser(db, SUPER, async (tx) => (await tx.query("select id from public.subscription_events")).rows.length);
    expect([asAdmin, asSuper]).toEqual([0, 1]);
    await expect(
      db.query("insert into public.subscription_events (source, event, external_key, payload) values ('transaction', 'paid', 'tx-1', '{}')"),
    ).rejects.toThrow(/duplicate key/);
  });
});
