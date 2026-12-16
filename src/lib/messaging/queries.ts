import "server-only";

import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth/session";
import { currentBranchId } from "@/lib/branches/queries";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";
import { reminderText, toWhatsAppNumber } from "@/lib/messaging/whatsapp";

export type MessageConsent = "granted" | "refused" | "unknown";

export interface ReminderRow {
  appointmentId: string;
  patientId: string;
  patientName: string;
  phone: string | null;
  /** wa.me number, or null when the phone can't be a WhatsApp number. */
  whatsAppNumber: string | null;
  doctorName: string;
  visitTypeName: string;
  start: string;
  consent: MessageConsent;
  lastSentAt: string | null;
  lastSentBy: string | null;
  text: { ar: string; en: string };
}

interface AppointmentQueryRow {
  id: string;
  scheduled_start: string;
  patient_id: string;
  patients: { full_name: string | null; phone: string | null; erased_at: string | null } | null;
  staff_profiles: { full_name: string } | null;
  visit_types: { name: string } | null;
}

/**
 * Appointments still to happen on `day` (YYYY-MM-DD, clinic time) that a
 * reminder makes sense for (scheduled or confirmed), with the patient's
 * WhatsApp number, their answer on messages consent, the last reminder
 * logged, and the ready-made reminder text in Arabic and English.
 */
export async function getReminderList(day: string): Promise<ReminderRow[]> {
  const [staff, supabase, branchId] = await Promise.all([requireStaff(), createClient(), currentBranchId()]);
  // The server runs in Cairo time (src/instrumentation.ts), so local midnight is the clinic's.
  const start = new Date(`${day}T00:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const [{ data: appointments, error }, { data: clinic }] = await Promise.all([
    supabase
      .from("appointments")
      .select(
        `id, scheduled_start, patient_id,
         patients ( full_name, phone, erased_at ),
         staff_profiles!appointments_doctor_id_fkey ( full_name ),
         visit_types ( name )`,
      )
      .gte("scheduled_start", start.toISOString())
      .lt("scheduled_start", end.toISOString())
      .in("status", ["scheduled", "confirmed"])
      .is("deleted_at", null)
      .match(branchId ? { branch_id: branchId } : {})
      .order("scheduled_start", { ascending: true }),
    supabase.from("clinics").select("name, phone, timezone").eq("id", staff.clinic_id ?? "").maybeSingle(),
  ]);
  if (error) {
    console.error("getReminderList failed", error);
    return [];
  }
  const rows = ((appointments ?? []) as unknown as AppointmentQueryRow[]).filter((row) => !row.patients?.erased_at);
  if (rows.length === 0) return [];

  const patientIds = [...new Set(rows.map((row) => row.patient_id))];
  const [{ data: consents }, { data: messages }] = await Promise.all([
    supabase
      .from("patient_consents")
      .select("patient_id, granted, recorded_at")
      .eq("kind", "messages")
      .in("patient_id", patientIds)
      .order("recorded_at", { ascending: false }),
    supabase
      .from("patient_messages")
      .select("appointment_id, sent_at, staff_profiles ( full_name )")
      .in(
        "appointment_id",
        rows.map((row) => row.id),
      )
      .order("sent_at", { ascending: false }),
  ]);

  const consentByPatient = new Map<string, MessageConsent>();
  for (const c of consents ?? []) {
    if (!consentByPatient.has(c.patient_id)) consentByPatient.set(c.patient_id, c.granted ? "granted" : "refused");
  }
  const lastByAppointment = new Map<string, { at: string; by: string | null }>();
  for (const m of messages ?? []) {
    if (m.appointment_id && !lastByAppointment.has(m.appointment_id)) {
      lastByAppointment.set(m.appointment_id, { at: m.sent_at, by: m.staff_profiles?.full_name ?? null });
    }
  }

  const timeZone = clinic?.timezone || APP_TIMEZONE;
  return rows.map((row) => {
    const details = {
      patientName: row.patients?.full_name ?? "",
      clinicName: clinic?.name ?? "",
      clinicPhone: clinic?.phone ?? null,
      doctorName: row.staff_profiles?.full_name ?? "",
      start: new Date(row.scheduled_start),
      timeZone,
    };
    const last = lastByAppointment.get(row.id);
    return {
      appointmentId: row.id,
      patientId: row.patient_id,
      patientName: details.patientName || "—",
      phone: row.patients?.phone ?? null,
      whatsAppNumber: toWhatsAppNumber(row.patients?.phone),
      doctorName: details.doctorName || "—",
      visitTypeName: row.visit_types?.name ?? "—",
      start: row.scheduled_start,
      consent: consentByPatient.get(row.patient_id) ?? "unknown",
      lastSentAt: last?.at ?? null,
      lastSentBy: last?.by ?? null,
      text: { ar: reminderText("ar", details), en: reminderText("en", details) },
    };
  });
}
