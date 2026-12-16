import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, createMigratedDatabase } from "./harness";

/** 0047: logging WhatsApp reminders, scoped to clinic + appointment, blocked after consent is withdrawn. */

const CLINIC = "eeeeeeee-0000-0000-0000-000000000001";
const OTHER_CLINIC = "eeeeeeee-0000-0000-0000-000000000002";
const RECEPTION = "eeeeeeee-0000-0000-0000-0000000000a1";
const OTHER_ADMIN = "eeeeeeee-0000-0000-0000-0000000000a2";
const DOCTOR = "eeeeeeee-0000-0000-0000-0000000000d1";
const PATIENT = "eeeeeeee-0000-0000-0000-0000000000e1";
const OTHER_PATIENT = "eeeeeeee-0000-0000-0000-0000000000e2";
const APPOINTMENT = "eeeeeeee-0000-0000-0000-0000000000f1";

let db: PGlite;

const logReminder = (patient = PATIENT, clinic = CLINIC, sender = RECEPTION) =>
  `insert into public.patient_messages (clinic_id, patient_id, appointment_id, kind, channel, sent_by)
   values ('${clinic}', '${patient}', '${APPOINTMENT}', 'appointment_reminder', 'whatsapp_link', '${sender}')`;

beforeAll(async () => {
  db = await createMigratedDatabase();
  await db.query("insert into public.clinics (id, name, slug) values ($1, 'Clinic F', 'clinic-f'), ($2, 'Clinic G', 'clinic-g')", [
    CLINIC,
    OTHER_CLINIC,
  ]);
  for (const [id, clinic, role, roleKey] of [
    [RECEPTION, CLINIC, "reception", "receptionist"],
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
    "insert into public.patients (id, clinic_id, first_name, last_name) values ($1, $3, 'Mona', 'Adel'), ($2, $3, 'Omar', 'Samy')",
    [PATIENT, OTHER_PATIENT, CLINIC],
  );
  const visitType = (
    await db.query<{ id: string }>("insert into public.visit_types (clinic_id, name) values ($1, 'Reminder test visit') returning id", [CLINIC])
  ).rows[0].id;
  await db.query(
    `insert into public.appointments (id, clinic_id, patient_id, doctor_id, visit_type_id, scheduled_start, scheduled_end)
     values ($1, $2, $3, $4, $5, now() + interval '1 day', now() + interval '1 day 30 minutes')`,
    [APPOINTMENT, CLINIC, PATIENT, DOCTOR, visitType],
  );
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("patient_messages", () => {
  it("lets reception log a reminder for the appointment's patient and read it back", async () => {
    const rows = await asUser(db, RECEPTION, async (tx) => {
      await tx.query(logReminder());
      return (await tx.query("select kind, channel from public.patient_messages")).rows;
    });
    expect(rows).toEqual([{ kind: "appointment_reminder", channel: "whatsapp_link" }]);
  });

  it("refuses another patient, another clinic, or someone else's name", async () => {
    await expect(asUser(db, RECEPTION, (tx) => tx.query(logReminder(OTHER_PATIENT)))).rejects.toThrow(/row-level security/);
    await expect(asUser(db, OTHER_ADMIN, (tx) => tx.query(logReminder(PATIENT, OTHER_CLINIC, OTHER_ADMIN)))).rejects.toThrow(
      /row-level security/,
    );
    await expect(asUser(db, RECEPTION, (tx) => tx.query(logReminder(PATIENT, CLINIC, DOCTOR)))).rejects.toThrow(/row-level security/);
  });

  it("refuses once the patient withdrew consent to messages", async () => {
    await expect(
      asUser(db, RECEPTION, async (tx) => {
        await tx.query(
          `insert into public.patient_consents (clinic_id, patient_id, kind, granted, method, recorded_by)
           values ($1, $2, 'messages', false, 'verbal', $3)`,
          [CLINIC, PATIENT, RECEPTION],
        );
        await tx.query(logReminder());
      }),
    ).rejects.toThrow(/row-level security/);
  });
});
