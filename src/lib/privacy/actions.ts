"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tr } from "@/lib/i18n/server-messages";
import { createClient } from "@/lib/supabase/server";
import { ensurePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { writeAuditLog } from "@/lib/audit/log";
import { CONSENT_GIVERS, CONSENT_KINDS, CONSENT_METHODS } from "@/lib/privacy/consents";

export interface PrivacyActionResult {
  error?: string;
  success?: boolean;
  /** Files that couldn't be removed from storage after an erase. */
  filesLeft?: number;
}

const consentSchema = z.object({
  patientId: z.uuid(),
  kind: z.enum(CONSENT_KINDS),
  granted: z.boolean(),
  method: z.enum(CONSENT_METHODS),
  givenBy: z.enum(CONSENT_GIVERS),
  note: z.string().trim().max(500).optional(),
});

export async function recordConsent(input: z.input<typeof consentSchema>): Promise<PrivacyActionResult> {
  const authz = await ensurePermission(PERMISSIONS.PATIENTS_EDIT);
  if (!authz.ok) return { error: await tr(authz.error) };
  const staff = authz.staff;
  if (!staff.clinic_id) return { error: await tr("Your account isn't assigned to a clinic yet.") };

  const parsed = consentSchema.safeParse(input);
  if (!parsed.success) return { error: await tr("Please fix the highlighted fields.") };
  const values = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("patient_consents").insert({
    clinic_id: staff.clinic_id,
    patient_id: values.patientId,
    kind: values.kind,
    granted: values.granted,
    method: values.method,
    given_by: values.givenBy,
    note: values.note || null,
    recorded_by: staff.id,
  });
  if (error) {
    console.error("recordConsent failed", error);
    return { error: await tr("Couldn't save the consent. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "patient.consent_recorded",
    entityType: "patient",
    entityId: values.patientId,
    changes: { kind: values.kind, granted: values.granted, method: values.method },
  });

  revalidatePath(`/patients/${values.patientId}`);
  return { success: true };
}

/**
 * Erases a patient's personal data (0046 erase_patient) and then removes
 * their photo and files from storage. `confirmation` must be the patient
 * number, typed by the user, so this can't happen by a stray click.
 */
export async function erasePatientData(patientId: string, confirmation: string): Promise<PrivacyActionResult> {
  const authz = await ensurePermission(PERMISSIONS.PATIENTS_PRIVACY);
  if (!authz.ok) return { error: await tr(authz.error) };
  const staff = authz.staff;
  if (!staff.clinic_id) return { error: await tr("Your account isn't assigned to a clinic yet.") };

  const supabase = await createClient();
  const { data: patient } = await supabase
    .from("patients")
    .select("patient_number")
    .eq("id", patientId)
    .maybeSingle();
  if (!patient || confirmation.trim().replace(/^#/, "") !== patient.patient_number) {
    return { error: await tr("Type the patient number exactly to confirm.") };
  }

  const { data: paths, error } = await supabase.rpc("erase_patient", { p_patient_id: patientId });
  if (error) {
    console.error("erase_patient failed", error);
    return { error: await tr("Couldn't erase the patient's data. Please try again.") };
  }

  let filesLeft = 0;
  const toRemove = paths ?? [];
  for (let i = 0; i < toRemove.length; i += 100) {
    const chunk = toRemove.slice(i, i + 100);
    const { error: removeError } = await supabase.storage.from("patient-files").remove(chunk);
    if (removeError) {
      console.error("erasePatientData: storage remove failed", removeError);
      filesLeft += chunk.length;
    }
  }

  revalidatePath(`/patients/${patientId}`);
  revalidatePath("/patients");
  return { success: true, filesLeft };
}
