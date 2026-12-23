"use server";

import { localizedFieldErrors, tr } from "@/lib/i18n/server-messages";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ensurePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { writeAuditLog } from "@/lib/audit/log";
import { patientFormSchema, patientFormValuesFromFormData } from "@/lib/patients/schema";
import { findPatientByPhone, findPatientByNationalId } from "@/lib/patients/queries";
import { clinicalInfoRowFromValues, patientInsuranceRowFromValues, patientRowFromValues } from "@/lib/patients/rows";
import type { PatientFileType } from "@/types/domain";

export interface PatientActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: boolean;
  patientId?: string;
}

const DUPLICATE_KEY_ERROR = "23505";

/** A duplicate that branch staff couldn't see when it was looked up is a patient of another branch. */
function duplicateMessage(staffBranchId: string | null, message: string): Promise<string> {
  return tr(staffBranchId ? "This patient is already registered in another branch. Ask the manager to book them in yours." : message);
}

export async function createPatient(formData: FormData): Promise<PatientActionState> {
  const authz = await ensurePermission(PERMISSIONS.PATIENTS_CREATE);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const parsed = patientFormSchema.safeParse(patientFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }
  const values = parsed.data;

  if (values.phone) {
    const existing = await findPatientByPhone(staff.clinic_id, values.phone);
    if (existing) {
      return {
        error: (await tr("A patient with this phone number already exists ({name}).")).replace("{name}", existing.full_name ?? ""),
        fieldErrors: { phone: await tr("Phone number already in use") },
      };
    }
  }

  if (values.national_id) {
    const existing = await findPatientByNationalId(staff.clinic_id, values.national_id);
    if (existing) {
      return {
        error: (await tr("A patient with this national ID already exists ({name}).")).replace("{name}", existing.full_name ?? ""),
        fieldErrors: { national_id: await tr("National ID already in use") },
      };
    }
  }

  const supabase = await createClient();
  const { data: patient, error } = await supabase
    .from("patients")
    .insert({ ...patientRowFromValues(values, staff.clinic_id), created_by: staff.id })
    .select()
    .single();

  if (error || !patient) {
    if (error?.code === DUPLICATE_KEY_ERROR) {
      if (error.message?.includes("national_id")) {
        return {
          error: await duplicateMessage(staff.branch_id, "A patient with this national ID already exists."),
          fieldErrors: { national_id: await tr("National ID already in use") },
        };
      }
      return {
        error: await duplicateMessage(staff.branch_id, "A patient with this phone number already exists."),
        fieldErrors: { phone: await tr("Phone number already in use") },
      };
    }
    console.error("createPatient: patient insert failed", error);
    return { error: await tr("Couldn't save the patient. Please try again.") };
  }

  const { error: clinicalError } = await supabase.from("patient_clinical_info").insert({
    patient_id: patient.id,
    clinic_id: staff.clinic_id,
    ...clinicalInfoRowFromValues(values),
    updated_by: staff.id,
  });

  if (clinicalError) {
    console.error("createPatient: clinical info insert failed", clinicalError);
    await supabase.from("patients").delete().eq("id", patient.id);
    return { error: await tr("Couldn't save the patient's medical information. Please try again.") };
  }

  const { error: insuranceError } = await supabase.from("patient_insurance").insert({
    patient_id: patient.id,
    clinic_id: staff.clinic_id,
    ...patientInsuranceRowFromValues(values),
  });

  if (insuranceError) {
    console.error("createPatient: insurance insert failed", insuranceError);
    return { error: await tr("Patient details were saved, but insurance information failed to save.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "patient.created",
    entityType: "patient",
    entityId: patient.id,
    changes: { full_name: patient.full_name, patient_number: patient.patient_number },
  });

  revalidatePath("/patients");
  return { success: true, patientId: patient.id };
}

export async function updatePatient(patientId: string, formData: FormData): Promise<PatientActionState> {
  const authz = await ensurePermission(PERMISSIONS.PATIENTS_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const parsed = patientFormSchema.safeParse(patientFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }
  const values = parsed.data;

  if (values.phone) {
    const existing = await findPatientByPhone(staff.clinic_id, values.phone, patientId);
    if (existing) {
      return {
        error: (await tr("A patient with this phone number already exists ({name}).")).replace("{name}", existing.full_name ?? ""),
        fieldErrors: { phone: await tr("Phone number already in use") },
      };
    }
  }

  if (values.national_id) {
    const existing = await findPatientByNationalId(staff.clinic_id, values.national_id, patientId);
    if (existing) {
      return {
        error: (await tr("A patient with this national ID already exists ({name}).")).replace("{name}", existing.full_name ?? ""),
        fieldErrors: { national_id: await tr("National ID already in use") },
      };
    }
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("patients")
    .update({ ...patientRowFromValues(values, staff.clinic_id), updated_by: staff.id })
    .eq("id", patientId);

  if (error) {
    if (error.code === DUPLICATE_KEY_ERROR) {
      if (error.message?.includes("national_id")) {
        return {
          error: await duplicateMessage(staff.branch_id, "A patient with this national ID already exists."),
          fieldErrors: { national_id: await tr("National ID already in use") },
        };
      }
      return {
        error: await duplicateMessage(staff.branch_id, "A patient with this phone number already exists."),
        fieldErrors: { phone: await tr("Phone number already in use") },
      };
    }
    console.error("updatePatient: patient update failed", error);
    return { error: await tr("Couldn't save the patient. Please try again.") };
  }

  const { error: clinicalError } = await supabase.from("patient_clinical_info").upsert(
    {
      patient_id: patientId,
      clinic_id: staff.clinic_id,
      ...clinicalInfoRowFromValues(values),
      updated_by: staff.id,
    },
    { onConflict: "patient_id" },
  );

  if (clinicalError) {
    console.error("updatePatient: clinical info upsert failed", clinicalError);
    return { error: await tr("Patient details were saved, but medical information failed to update.") };
  }

  const { error: insuranceError } = await supabase.from("patient_insurance").upsert(
    {
      patient_id: patientId,
      clinic_id: staff.clinic_id,
      ...patientInsuranceRowFromValues(values),
    },
    { onConflict: "patient_id" },
  );

  if (insuranceError) {
    console.error("updatePatient: insurance upsert failed", insuranceError);
    return { error: await tr("Patient details were saved, but insurance information failed to update.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "patient.updated",
    entityType: "patient",
    entityId: patientId,
  });

  revalidatePath("/patients");
  revalidatePath(`/patients/${patientId}`);
  return { success: true, patientId };
}

async function setPatientStatus(patientId: string, status: "active" | "inactive" | "archived", action: string) {
  const authz = await ensurePermission(PERMISSIONS.PATIENTS_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("patients")
    .update({ status, updated_by: staff.id })
    .eq("id", patientId);

  if (error) {
    console.error(`${action} failed`, error);
    return { error: await tr("Something went wrong. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action,
    entityType: "patient",
    entityId: patientId,
  });

  revalidatePath("/patients");
  revalidatePath(`/patients/${patientId}`);
  return { success: true };
}

export async function archivePatient(patientId: string) {
  return setPatientStatus(patientId, "archived", "patient.archived");
}

export async function restorePatient(patientId: string) {
  return setPatientStatus(patientId, "active", "patient.restored");
}

export async function deletePatient(patientId: string) {
  const authz = await ensurePermission(PERMISSIONS.PATIENTS_DELETE);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("patients")
    .update({ deleted_at: new Date().toISOString(), updated_by: staff.id })
    .eq("id", patientId);

  if (error) {
    console.error("deletePatient failed", error);
    return { error: await tr("Something went wrong. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "patient.deleted",
    entityType: "patient",
    entityId: patientId,
  });

  revalidatePath("/patients");
  return { success: true };
}

export interface RecordPatientFileInput {
  patientId: string;
  fileType: PatientFileType;
  storagePath: string;
  description?: string;
  setAsProfilePhoto?: boolean;
}

/** Records metadata for a file the client already uploaded directly to Storage. */
export async function recordPatientFile(input: RecordPatientFileInput) {
  const authz = await ensurePermission(PERMISSIONS.PATIENTS_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("patient_files").insert({
    patient_id: input.patientId,
    clinic_id: staff.clinic_id,
    file_type: input.fileType,
    storage_path: input.storagePath,
    description: input.description ?? null,
    uploaded_by: staff.id,
  });

  if (error) {
    console.error("recordPatientFile failed", error);
    return { error: await tr("The file uploaded, but we couldn't save it to the patient's record.") };
  }

  if (input.setAsProfilePhoto) {
    await supabase
      .from("patients")
      .update({ photo_path: input.storagePath, updated_by: staff.id })
      .eq("id", input.patientId);
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "patient.file_uploaded",
    entityType: "patient",
    entityId: input.patientId,
    changes: { file_type: input.fileType },
  });

  revalidatePath(`/patients/${input.patientId}`);
  return { success: true };
}

export async function deletePatientFile(fileId: string, patientId: string) {
  const authz = await ensurePermission(PERMISSIONS.PATIENTS_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { data: file } = await supabase.from("patient_files").select("storage_path").eq("id", fileId).single();

  const { error } = await supabase.from("patient_files").delete().eq("id", fileId);
  if (error) {
    console.error("deletePatientFile failed", error);
    return { error: await tr("Couldn't remove the file. Please try again.") };
  }

  if (file?.storage_path) {
    await supabase.storage.from("patient-files").remove([file.storage_path]);
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "patient.file_deleted",
    entityType: "patient",
    entityId: patientId,
  });

  revalidatePath(`/patients/${patientId}`);
  return { success: true };
}
