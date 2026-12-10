import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, createMigratedDatabase } from "./harness";

/**
 * Tenant isolation: a signed-in staff member of clinic A must never read,
 * create, change or delete anything belonging to clinic B — enforced by
 * Postgres RLS itself, so it holds even if application code has a bug.
 * Runs against the real migrations (see harness.ts), seeded as the
 * superuser, then exercised exactly the way PostgREST runs a request.
 */

const CLINIC_A = "aaaaaaaa-0000-0000-0000-000000000001";
const CLINIC_B = "bbbbbbbb-0000-0000-0000-000000000001";
const ADMIN_A = "aaaaaaaa-0000-0000-0000-0000000000a1";
const DOCTOR_A = "aaaaaaaa-0000-0000-0000-0000000000d1";
const RECEPTION_A = "aaaaaaaa-0000-0000-0000-0000000000e1";
const ADMIN_B = "bbbbbbbb-0000-0000-0000-0000000000a1";
const DOCTOR_B = "bbbbbbbb-0000-0000-0000-0000000000d1";
const NO_PROFILE_USER = "cccccccc-0000-0000-0000-0000000000c1";
const PATIENT_A = "aaaaaaaa-0000-0000-0000-0000000000f1";
const PATIENT_B = "bbbbbbbb-0000-0000-0000-0000000000f1";

const CLINIC_A_STAFF = [
  ["admin", ADMIN_A],
  ["doctor", DOCTOR_A],
  ["reception", RECEPTION_A],
] as const;

let db: PGlite;
let clinicScopedTables: string[] = [];

async function seedClinic(
  clinicId: string,
  slug: string,
  staff: Array<[id: string, role: string]>,
  doctorId: string,
  patientId: string,
) {
  await db.query("insert into public.clinics (id, name, slug) values ($1, $2, $2)", [clinicId, slug]);
  for (const [id, role] of staff) {
    await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${role}@${slug}.test`]);
    await db.query(
      "insert into public.staff_profiles (id, clinic_id, full_name, role) values ($1, $2, $3, $4::public.staff_role)",
      [id, clinicId, `${role} ${slug}`, role],
    );
  }
  await db.query(
    "insert into public.patients (id, clinic_id, first_name, last_name) values ($1, $2, 'Test', $3)",
    [patientId, clinicId, slug],
  );
  await db.query(
    "insert into public.patient_clinical_notes (clinic_id, patient_id, note) values ($1, $2, 'private note')",
    [clinicId, patientId],
  );
  await db.query("insert into public.invoices (clinic_id, patient_id) values ($1, $2)", [clinicId, patientId]);
  await db.query("insert into public.treatment_plans (clinic_id, patient_id) values ($1, $2)", [clinicId, patientId]);
  await db.query(
    `insert into public.patient_files (clinic_id, patient_id, file_type, storage_path)
     values ($1::uuid, $2::uuid, 'radiograph', $1::text || '/' || $2::text || '/xray.png')`,
    [clinicId, patientId],
  );
  await db.query(
    `insert into storage.objects (bucket_id, name) values ('patient-files', $1::text || '/' || $2::text || '/xray.png')`,
    [clinicId, patientId],
  );
  await db.query(
    `insert into public.appointments (clinic_id, patient_id, doctor_id, visit_type_id, scheduled_start, scheduled_end)
     select $1::uuid, $2::uuid, $3::uuid, id, now() + interval '1 day', now() + interval '1 day 30 minutes'
     from public.visit_types where clinic_id = $1 limit 1`,
    [clinicId, patientId, doctorId],
  );
  await db.query(
    "insert into public.audit_log (clinic_id, actor_id, action, entity_type) values ($1, $2, 'test.seed', 'patient')",
    [clinicId, staff[0][0]],
  );
}

beforeAll(async () => {
  db = await createMigratedDatabase();

  await seedClinic(
    CLINIC_A,
    "clinic-a",
    CLINIC_A_STAFF.map(([role, id]) => [id, role]),
    DOCTOR_A,
    PATIENT_A,
  );
  await seedClinic(
    CLINIC_B,
    "clinic-b",
    [
      [ADMIN_B, "admin"],
      [DOCTOR_B, "doctor"],
    ],
    DOCTOR_B,
    PATIENT_B,
  );
  await db.query("insert into auth.users (id, email) values ($1, 'stranger@nowhere.test')", [NO_PROFILE_USER]);

  const { rows } = await db.query<{ table_name: string }>(
    `select distinct table_name from information_schema.columns
     where table_schema = 'public' and column_name = 'clinic_id'
       and table_name in (select tablename from pg_tables where schemaname = 'public')
     order by table_name`,
  );
  clinicScopedTables = rows.map((row) => row.table_name);
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("tenant isolation (RLS)", () => {
  it("covers every clinic-scoped table with row level security", async () => {
    expect(clinicScopedTables.length).toBeGreaterThan(30);
    const { rows } = await db.query<{ tablename: string }>(
      `select tablename from pg_tables
       where schemaname = 'public' and not rowsecurity and tablename = any($1)`,
      [clinicScopedTables],
    );
    expect(rows.map((row) => row.tablename)).toEqual([]);
  });

  it("seeded data actually exists for both clinics (so the checks below are meaningful)", async () => {
    for (const table of ["patients", "appointments", "invoices", "patient_clinical_notes", "patient_files", "audit_log"]) {
      const { rows } = await db.query<{ clinics: number }>(
        `select count(distinct clinic_id)::int as clinics from public.${table}`,
      );
      expect(rows[0].clinics, table).toBe(2);
    }
  });

  for (const [role, userId] of CLINIC_A_STAFF) {
    it(`${role} of clinic A sees zero rows of clinic B in every clinic-scoped table`, async () => {
      const leaks = await asUser(db, userId, async (tx) => {
        const found: string[] = [];
        for (const table of clinicScopedTables) {
          const { rows } = await tx.query<{ n: number }>(
            `select count(*)::int as n from public.${table} where clinic_id <> $1`,
            [CLINIC_A],
          );
          if (rows[0].n > 0) found.push(`${table}: ${rows[0].n}`);
        }
        return found;
      });
      expect(leaks).toEqual([]);
    });
  }

  it("admin of clinic A still sees their own clinic's patients (RLS isn't just blocking everything)", async () => {
    const ids = await asUser(db, ADMIN_A, async (tx) => {
      const { rows } = await tx.query<{ id: string }>("select id from public.patients");
      return rows.map((row) => row.id);
    });
    expect(ids).toEqual([PATIENT_A]);
  });

  it("only sees its own clinic and its own staff", async () => {
    const result = await asUser(db, ADMIN_A, async (tx) => {
      const clinics = await tx.query<{ id: string }>("select id from public.clinics");
      const staff = await tx.query<{ n: number }>(
        "select count(*)::int as n from public.staff_profiles where clinic_id is distinct from $1",
        [CLINIC_A],
      );
      return { clinics: clinics.rows.map((row) => row.id), otherStaff: staff.rows[0].n };
    });
    expect(result.clinics).toEqual([CLINIC_A]);
    expect(result.otherStaff).toBe(0);
  });

  it("cannot create a patient inside clinic B", async () => {
    await expect(
      asUser(db, ADMIN_A, (tx) =>
        tx.query("insert into public.patients (clinic_id, first_name, last_name) values ($1, 'Evil', 'Insert')", [
          CLINIC_B,
        ]),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("cannot update or delete clinic B's patient", async () => {
    const affected = await asUser(db, ADMIN_A, async (tx) => {
      const updated = await tx.query("update public.patients set first_name = 'Hacked' where id = $1", [PATIENT_B]);
      const deleted = await tx.query("delete from public.patients where id = $1", [PATIENT_B]);
      return { updated: updated.affectedRows ?? 0, deleted: deleted.affectedRows ?? 0 };
    });
    expect(affected).toEqual({ updated: 0, deleted: 0 });

    const { rows } = await db.query<{ first_name: string }>("select first_name from public.patients where id = $1", [
      PATIENT_B,
    ]);
    expect(rows[0].first_name).toBe("Test");
  });

  it("cannot move its own patient into clinic B", async () => {
    await expect(
      asUser(db, ADMIN_A, (tx) => tx.query("update public.patients set clinic_id = $1 where id = $2", [CLINIC_B, PATIENT_A])),
    ).rejects.toThrow(/row-level security/i);
  });

  it("cannot read or upload files in clinic B's storage folder", async () => {
    const visible = await asUser(db, ADMIN_A, async (tx) => {
      const { rows } = await tx.query<{ name: string }>("select name from storage.objects where bucket_id = 'patient-files'");
      return rows.map((row) => row.name);
    });
    expect(visible.every((name) => name.startsWith(`${CLINIC_A}/`))).toBe(true);
    expect(visible.length).toBe(1);

    await expect(
      asUser(db, ADMIN_A, (tx) =>
        tx.query("insert into storage.objects (bucket_id, name) values ('patient-files', $1)", [
          `${CLINIC_B}/${PATIENT_B}/planted.png`,
        ]),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it("search_patients RPC only returns the caller's clinic", async () => {
    const ids = await asUser(db, ADMIN_A, async (tx) => {
      const { rows } = await tx.query<{ id: string }>("select id from public.search_patients()");
      return rows.map((row) => row.id);
    });
    expect(ids).toEqual([PATIENT_A]);
  });

  it("a signed-in user with no staff profile sees no clinic data at all", async () => {
    const leaks = await asUser(db, NO_PROFILE_USER, async (tx) => {
      const found: string[] = [];
      for (const table of clinicScopedTables) {
        const { rows } = await tx.query<{ n: number }>(`select count(*)::int as n from public.${table}`);
        if (rows[0].n > 0) found.push(`${table}: ${rows[0].n}`);
      }
      return found;
    });
    expect(leaks).toEqual([]);
  });
});
