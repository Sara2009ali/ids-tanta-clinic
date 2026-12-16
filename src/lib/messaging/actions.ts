"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tr } from "@/lib/i18n/server-messages";
import { createClient } from "@/lib/supabase/server";
import { ensurePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";

/**
 * Records that a WhatsApp reminder was opened for this appointment. The
 * database refuses it (RLS, 0047) when the patient withdrew consent to
 * messages, so that rule holds even if the screen is out of date.
 */
export async function logReminderSent(appointmentId: string): Promise<{ error?: string; sentAt?: string }> {
  const authz = await ensurePermission(PERMISSIONS.APPOINTMENTS_VIEW);
  if (!authz.ok) return { error: await tr(authz.error) };
  const staff = authz.staff;
  if (!staff.clinic_id) return { error: await tr("Your account isn't assigned to a clinic yet.") };
  if (!z.uuid().safeParse(appointmentId).success) return { error: await tr("Invalid value") };

  const supabase = await createClient();
  const { data: appointment } = await supabase
    .from("appointments")
    .select("patient_id")
    .eq("id", appointmentId)
    .maybeSingle();
  if (!appointment) return { error: await tr("Couldn't save the reminder. Please try again.") };

  const { data, error } = await supabase
    .from("patient_messages")
    .insert({
      clinic_id: staff.clinic_id,
      patient_id: appointment.patient_id,
      appointment_id: appointmentId,
      kind: "appointment_reminder",
      channel: "whatsapp_link",
      sent_by: staff.id,
    })
    .select("sent_at")
    .single();
  if (error) {
    // 42501 = row-level security: in practice, the patient said no to messages.
    if (error.code === "42501") return { error: await tr("This patient doesn't agree to receive messages.") };
    console.error("logReminderSent failed", error);
    return { error: await tr("Couldn't save the reminder. Please try again.") };
  }

  revalidatePath("/appointments/reminders");
  return { sentAt: data.sent_at };
}
