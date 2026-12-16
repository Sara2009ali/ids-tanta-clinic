import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, createMigratedDatabase } from "./harness";

/** 0046: consent history, and erase_patient() removing personal data but keeping clinic records. */

const CLINIC = "dddddddd-0000-0000-0000-000000000001";
const OTHER_CLINIC = "dddddddd-0000-0000-0000-000000000002";
const ADMIN = "dddddddd-0000-0000-0000-0000000000a1";
const RECEPTION_MANAGER = "dddddddd-0000-0000-0000-0000000000a2";
const OTHER_ADMIN = "dddddddd-0000-0000-0000-0000000000a3";
const DOCTOR = "dddddddd-0000-0000-0000-0000000000d1";
const PATIENT = "dddddddd-0000-0000-0000-0000000000e1";
const INVOICE = "dddddddd-0000-0000-0000-0000000000b1";

let db: PGlite;

beforeAll(async () => {
  db = await createMigratedDatabase();
  await db.query("insert into public.clinics (id, name, slug) values ($1, 'Clinic D', 'clinic-d'), ($2, 'Clinic E', 'clinic-e')", [
    CLINIC,
    OTHER_CLINIC,
  ]);
  for (const [id, clinic, role, roleKey] of [
    [ADMIN, CLINIC, "admin", "admin"],
    [RECEPTION_MANAGER, CLINIC, "reception", "reception_manager"],
    [OTHER_ADMIN, OTHER_CLINIC, "admin", "admin"],
    [DOCTOR, CLINIC, "doctor", "dentist"],
  ]) {
    await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@test.test`]);
    await db.query(
      `insert into public.staff_profiles (id, clinic_id, full_name, role, role_id)
       values ($1, $2, 'Staff', $3::public.staff_role, (select id from public.roles where key = $4))`,
      [id, clinic, role, roleKey],
    );
  }
  await db.query(
    `insert into public.patients (id, clinic_id, first_name, last_name, phone, email, national_id, date_of_birth, photo_path, tags)
     values ($1, $2, 'Mona', 'Adel Hassan', '01011112222', 'mona@example.test', '29001011234567', '1990-01-01', 'c/p/photo.jpg', '{vip}')`,
    [PATIENT, CLINIC],
  );
  await db.query(
    "insert into public.patient_clinical_info (patient_id, clinic_id, allergies, notes) values ($1, $2, '{penicillin}', 'anxious patient')",
    [PATIENT, CLINIC],
  );
  await db.query(
    "insert into public.patient_files (patient_id, clinic_id, file_type, storage_path) values ($1, $2, 'radiograph', 'c/p/xray.png')",
    [PATIENT, CLINIC],
  );
  await db.query("insert into public.patient_medical_alerts (patient_id, clinic_id, label) values ($1, $2, 'Diabetic')", [PATIENT, CLINIC]);
  const visitType = (
    await db.query<{ id: string }>("insert into public.visit_types (clinic_id, name) values ($1, 'Erasure test visit') returning id", [CLINIC])
  ).rows[0].id;
  const appointment = (
    await db.query<{ id: string }>(
      `insert into public.appointments (clinic_id, patient_id, doctor_id, visit_type_id, scheduled_start, scheduled_end, notes)
       values ($1, $2, $3, $4, now(), now() + interval '30 minutes', 'comes with her husband Ali') returning id`,
      [CLINIC, PATIENT, DOCTOR, visitType],
    )
  ).rows[0].id;
  await db.query(
    "insert into public.invoices (id, clinic_id, patient_id, appointment_id, status, notes) values ($1, $2, $3, $4, 'unpaid', 'call Mona')",
    [INVOICE, CLINIC, PATIENT, appointment],
  );
  await db.query(
    `insert into public.invoice_items (clinic_id, invoice_id, description, unit_price, line_total, visit_type_id)
     values ($1, $2, 'Filling', 800, 800, $3)`,
    [CLINIC, INVOICE, visitType],
  );
  await db.query(
    `insert into public.notifications (clinic_id, type, priority, source, title, body, entity_type, entity_id)
     values ($1, 'info', 'normal', 'recalls.auto_created', 'Recall', 'Recall due for Mona Adel', 'patient', $2)`,
    [CLINIC, PATIENT],
  );
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("patient consents", () => {
  it("records a history that can't be edited", async () => {
    const rows = await asUser(db, RECEPTION_MANAGER, async (tx) => {
      await tx.query(
        `insert into public.patient_consents (clinic_id, patient_id, kind, granted, method, recorded_by, note)
         values ($1, $2, 'data_processing', true, 'signed_form', $3, 'form #12')`,
        [CLINIC, PATIENT, RECEPTION_MANAGER],
      );
      await tx.query("update public.patient_consents set granted = false");
      await tx.query("delete from public.patient_consents");
      return (await tx.query<{ granted: boolean }>("select granted from public.patient_consents")).rows;
    });
    expect(rows).toEqual([{ granted: true }]);
  });

  it("can't be recorded in someone else's name or clinic", async () => {
    await expect(
      asUser(db, RECEPTION_MANAGER, (tx) =>
        tx.query(
          `insert into public.patient_consents (clinic_id, patient_id, kind, granted, method, recorded_by)
           values ($1, $2, 'messages', true, 'verbal', $3)`,
          [CLINIC, PATIENT, ADMIN],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asUser(db, OTHER_ADMIN, (tx) =>
        tx.query(
          `insert into public.patient_consents (clinic_id, patient_id, kind, granted, method, recorded_by)
           values ($1, $2, 'messages', true, 'verbal', $3)`,
          [OTHER_CLINIC, PATIENT, OTHER_ADMIN],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("erase_patient", () => {
  it("is refused without patients.privacy, and across clinics", async () => {
    await expect(asUser(db, RECEPTION_MANAGER, (tx) => tx.query("select public.erase_patient($1)", [PATIENT]))).rejects.toThrow(
      /permission denied/,
    );
    await expect(asUser(db, OTHER_ADMIN, (tx) => tx.query("select public.erase_patient($1)", [PATIENT]))).rejects.toThrow(
      /patient not found/,
    );
  });

  it("removes personal data, keeps the clinic records, and returns the files to delete", async () => {
    // asUser rolls back at the end, so everything is checked inside it.
    const result = await asUser(db, ADMIN, async (tx) => {
      await tx.query(
        `insert into public.patient_consents (clinic_id, patient_id, kind, granted, method, recorded_by, note)
         values ($1, $2, 'data_processing', true, 'signed_form', $3, 'form #12')`,
        [CLINIC, PATIENT, ADMIN],
      );
      const paths = (await tx.query<{ paths: string[] }>("select public.erase_patient($1) as paths", [PATIENT])).rows[0].paths;
      const again = (await tx.query<{ paths: string[] }>("select public.erase_patient($1) as paths", [PATIENT])).rows[0].paths;
      const patient = (
        await tx.query(
          `select full_name, phone, email, national_id, date_of_birth, photo_path, tags, status, erased_at is not null as erased, erased_by
           from public.patients where id = $1`,
          [PATIENT],
        )
      ).rows[0];
      const count = async (sql: string) => (await tx.query(sql, [PATIENT])).rows.length;
      return {
        paths,
        again,
        patient,
        clinical: (await tx.query("select allergies, notes from public.patient_clinical_info where patient_id = $1", [PATIENT])).rows[0],
        files: await count("select 1 from public.patient_files where patient_id = $1"),
        alerts: await count("select 1 from public.patient_medical_alerts where patient_id = $1"),
        notifications: await count("select 1 from public.notifications where entity_id = $1"),
        consentNotes: (await tx.query("select note from public.patient_consents where patient_id = $1", [PATIENT])).rows,
        appointmentNotes: (await tx.query("select notes from public.appointments where patient_id = $1", [PATIENT])).rows,
        invoice: (await tx.query<{ notes: string | null; total: string }>("select notes, total from public.invoices where id = $1", [INVOICE])).rows[0],
        audit: await count("select 1 from public.audit_log where action = 'patient.erased' and entity_id = $1"),
        refill: await tx
          .query("update public.patients set phone = '01099999999' where id = $1", [PATIENT])
          .then(() => "allowed")
          .catch((e: Error) => e.message),
      };
    });

    expect(result.paths.sort()).toEqual(["c/p/photo.jpg", "c/p/xray.png"]);
    expect(result.again).toEqual([]);
    expect(result.patient).toMatchObject({
      full_name: "#000001",
      phone: null,
      email: null,
      national_id: null,
      date_of_birth: null,
      photo_path: null,
      tags: [],
      status: "archived",
      erased: true,
      erased_by: ADMIN,
    });
    expect(result.clinical).toEqual({ allergies: [], notes: null });
    expect(result.files).toBe(0);
    expect(result.alerts).toBe(0);
    expect(result.notifications).toBe(0);
    expect(result.consentNotes).toEqual([{ note: null }]);
    expect(result.appointmentNotes).toEqual([{ notes: null }]);
    expect(result.invoice).toMatchObject({ notes: null });
    expect(Number(result.invoice.total)).toBe(800);
    expect(result.audit).toBe(1);
    expect(result.refill).toMatch(/patient data was erased/);
  });
});
