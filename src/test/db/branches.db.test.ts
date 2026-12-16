import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, createMigratedDatabase } from "./harness";

/** 0048: branches — default branch per clinic, branch filled in on insert, cross-branch/cross-clinic refused. */

const CLINIC = "ffffffff-0000-0000-0000-000000000001";
const OTHER_CLINIC = "ffffffff-0000-0000-0000-000000000002";
const ADMIN = "ffffffff-0000-0000-0000-0000000000a1";
const RECEPTION = "ffffffff-0000-0000-0000-0000000000a2";
const DOCTOR = "ffffffff-0000-0000-0000-0000000000d1";
const PATIENT = "ffffffff-0000-0000-0000-0000000000e1";

let db: PGlite;
let visitType: string;

beforeAll(async () => {
  db = await createMigratedDatabase();
  await db.query(
    "insert into public.clinics (id, name, slug, phone) values ($1, 'Smile Tanta', 'smile-tanta', '0403334455'), ($2, 'Other', 'other', null)",
    [CLINIC, OTHER_CLINIC],
  );
  for (const [id, role, roleKey] of [
    [ADMIN, "admin", "admin"],
    [RECEPTION, "reception", "receptionist"],
    [DOCTOR, "doctor", "dentist"],
  ]) {
    await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@test.test`]);
    await db.query(
      `insert into public.staff_profiles (id, clinic_id, full_name, role, role_id)
       values ($1, $2, 'Staff', $3::public.staff_role, (select id from public.roles where key = $4))`,
      [id, CLINIC, role, roleKey],
    );
  }
  await db.query("insert into public.patients (id, clinic_id, first_name, last_name) values ($1, $2, 'Mona', 'Adel')", [PATIENT, CLINIC]);
  visitType = (
    await db.query<{ id: string }>("insert into public.visit_types (clinic_id, name) values ($1, 'Branch test visit') returning id", [CLINIC])
  ).rows[0].id;
}, 120_000);

afterAll(async () => {
  await db?.close();
});

const defaultBranch = async (clinic = CLINIC) =>
  (await db.query<{ id: string }>("select id from public.branches where clinic_id = $1 and is_default", [clinic])).rows[0].id;

describe("branches", () => {
  it("gives every new clinic one default branch named after it", async () => {
    const { rows } = await db.query("select name, phone, is_default from public.branches where clinic_id = $1", [CLINIC]);
    expect(rows).toEqual([{ name: "Smile Tanta", phone: "0403334455", is_default: true }]);
  });

  it("lets an admin add a branch and move the default, but not reception", async () => {
    const result = await asUser(db, ADMIN, async (tx) => {
      const added = (
        await tx.query<{ id: string }>(
          "insert into public.branches (clinic_id, name, is_default) values ($1, 'El Mahalla', true) returning id",
          [CLINIC],
        )
      ).rows[0].id;
      const defaults = (await tx.query<{ id: string }>("select id from public.branches where clinic_id = $1 and is_default", [CLINIC]))
        .rows;
      return { added, defaults };
    });
    expect(result.defaults).toEqual([{ id: result.added }]);

    await expect(
      asUser(db, RECEPTION, (tx) => tx.query("insert into public.branches (clinic_id, name) values ($1, 'Kafr El Zayat')", [CLINIC])),
    ).rejects.toThrow(/row-level security/);
  });

  it("refuses leaving a clinic with no default, or deactivating the default", async () => {
    const main = await defaultBranch();
    await expect(
      asUser(db, ADMIN, (tx) => tx.query("update public.branches set is_default = false where id = $1", [main])),
    ).rejects.toThrow(/needs a default branch/);
    await expect(
      asUser(db, ADMIN, (tx) => tx.query("update public.branches set is_active = false where id = $1", [main])),
    ).rejects.toThrow(/branches_default_is_active/);
  });
});

describe("branch on records", () => {
  it("puts a branch-less appointment in the default branch, and its invoice in the appointment's branch", async () => {
    const result = await asUser(db, ADMIN, async (tx) => {
      const second = (
        await tx.query<{ id: string }>("insert into public.branches (clinic_id, name) values ($1, 'Second') returning id", [CLINIC])
      ).rows[0].id;
      const plain = (
        await tx.query<{ branch_id: string }>(
          `insert into public.appointments (clinic_id, patient_id, doctor_id, visit_type_id, scheduled_start, scheduled_end)
           values ($1, $2, $3, $4, now() + interval '2 days', now() + interval '2 days 30 minutes') returning branch_id`,
          [CLINIC, PATIENT, DOCTOR, visitType],
        )
      ).rows[0].branch_id;
      const atSecond = (
        await tx.query<{ id: string }>(
          `insert into public.appointments (clinic_id, branch_id, patient_id, doctor_id, visit_type_id, scheduled_start, scheduled_end)
           values ($1, $2, $3, $4, $5, now() + interval '3 days', now() + interval '3 days 30 minutes') returning id`,
          [CLINIC, second, PATIENT, DOCTOR, visitType],
        )
      ).rows[0].id;
      const invoiceBranch = (
        await tx.query<{ branch_id: string }>(
          "insert into public.invoices (clinic_id, patient_id, appointment_id, status) values ($1, $2, $3, 'unpaid') returning branch_id",
          [CLINIC, PATIENT, atSecond],
        )
      ).rows[0].branch_id;
      return { plain, second, invoiceBranch };
    });
    expect(result.plain).toBe(await defaultBranch());
    expect(result.invoiceBranch).toBe(result.second);
  });

  it("refuses a chair from another branch and a branch from another clinic", async () => {
    const otherClinicBranch = await defaultBranch(OTHER_CLINIC);
    await expect(
      asUser(db, ADMIN, async (tx) => {
        const second = (
          await tx.query<{ id: string }>("insert into public.branches (clinic_id, name) values ($1, 'Third') returning id", [CLINIC])
        ).rows[0].id;
        const chair = (
          await tx.query<{ id: string }>("insert into public.chairs (clinic_id, label) values ($1, 'Branch test chair') returning id", [CLINIC])
        ).rows[0].id; // default branch
        await tx.query(
          `insert into public.appointments (clinic_id, branch_id, chair_id, patient_id, doctor_id, visit_type_id, scheduled_start, scheduled_end)
           values ($1, $2, $3, $4, $5, $6, now() + interval '4 days', now() + interval '4 days 30 minutes')`,
          [CLINIC, second, chair, PATIENT, DOCTOR, visitType],
        );
      }),
    ).rejects.toThrow(/chair is in another branch/);

    await expect(
      asUser(db, ADMIN, (tx) =>
        tx.query("insert into public.chairs (clinic_id, branch_id, label) values ($1, $2, 'Sneaky')", [CLINIC, otherClinicBranch]),
      ),
    ).rejects.toThrow(/another clinic/);
  });
});

describe("chair names", () => {
  it("can repeat across branches but not within one", async () => {
    const result = await asUser(db, ADMIN, async (tx) => {
      const other = (
        await tx.query<{ id: string }>("insert into public.branches (clinic_id, name) values ($1, 'Chairs branch') returning id", [CLINIC])
      ).rows[0].id;
      await tx.query("insert into public.chairs (clinic_id, label) values ($1, 'Unit A')", [CLINIC]);
      await tx.query("insert into public.chairs (clinic_id, branch_id, label) values ($1, $2, 'Unit A')", [CLINIC, other]);
      return tx
        .query("insert into public.chairs (clinic_id, branch_id, label) values ($1, $2, 'Unit A')", [CLINIC, other])
        .then(() => "allowed")
        .catch((e: Error) => e.message);
    });
    expect(result).toMatch(/chairs_branch_label_unique/);
  });
});

describe("new clinic", () => {
  it("gets its starter chairs in its default branch", async () => {
    const { rows } = await db.query<{ label: string; in_default: boolean }>(
      `select c.label, b.is_default as in_default from public.chairs c join public.branches b on b.id = c.branch_id
       where c.clinic_id = $1 order by c.label`,
      [OTHER_CLINIC],
    );
    expect(rows).toEqual([
      { label: "Chair 1", in_default: true },
      { label: "Chair 2", in_default: true },
    ]);
  });
});
