"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ensurePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { writeAuditLog } from "@/lib/audit/log";
import { tr } from "@/lib/i18n/server-messages";
import {
  IMPORT_FIELDS,
  MAX_IMPORT_ROWS,
  buildPatientFromRow,
  markDuplicates,
  normalizePhone,
  type ImportRowResult,
  type RawImportRow,
} from "@/lib/patients/import";
import { clinicalInfoRowFromValues, patientInsuranceRowFromValues, patientRowFromValues } from "@/lib/patients/rows";

export interface ImportPatientsResult {
  error?: string;
  created?: number;
  /** Rows not saved, with English reasons (translated where shown). */
  skipped?: { rowNumber: number; name: string; reasons: string[] }[];
}

const BATCH_SIZE = 100;

/** Phones (normalized) and national IDs of the clinic's current patients, for duplicate checks. */
async function existingKeys(supabase: Awaited<ReturnType<typeof createClient>>, clinicId: string) {
  const phones = new Set<string>();
  const nationalIds = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("patients")
      .select("phone, national_id")
      .eq("clinic_id", clinicId)
      .is("deleted_at", null)
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    for (const row of data ?? []) {
      if (row.phone) phones.add(normalizePhone(row.phone));
      if (row.national_id) nationalIds.add(row.national_id.replace(/\s+/g, ""));
    }
    if (!data || data.length < 1000) break;
  }
  return { phones, nationalIds };
}

/** Only the known text fields, as strings — never trust the shape sent by the browser. */
function sanitizeRow(input: unknown): RawImportRow {
  const out: RawImportRow = {};
  if (!input || typeof input !== "object") return out;
  for (const field of IMPORT_FIELDS) {
    const value = (input as Record<string, unknown>)[field];
    if (typeof value === "string" && value.trim()) out[field] = value.trim().slice(0, 2000);
  }
  return out;
}

export async function importPatients(rows: { rowNumber: number; raw: RawImportRow }[]): Promise<ImportPatientsResult> {
  const authz = await ensurePermission(PERMISSIONS.PATIENTS_CREATE);
  if (!authz.ok) return { error: await tr(authz.error) };
  const staff = authz.staff;
  if (!staff.clinic_id) return { error: await tr("Your account isn't assigned to a clinic yet.") };
  if (!Array.isArray(rows) || rows.length === 0) return { error: await tr("There are no patients to import.") };
  if (rows.length > MAX_IMPORT_ROWS) {
    return { error: (await tr("You can import up to {max} patients at a time.")).replace("{max}", String(MAX_IMPORT_ROWS)) };
  }

  const supabase = await createClient();
  let existing;
  try {
    existing = await existingKeys(supabase, staff.clinic_id);
  } catch (error) {
    console.error("importPatients: loading existing patients failed", error);
    return { error: await tr("Couldn't check for existing patients. Please try again.") };
  }

  const results: ImportRowResult[] = markDuplicates(
    rows.map((row, index) => buildPatientFromRow(sanitizeRow(row?.raw), Number(row?.rowNumber) || index + 2)),
    existing,
  );

  const skipped = results.filter((r) => !r.values).map((r) => ({ rowNumber: r.rowNumber, name: r.displayName, reasons: r.errors }));
  const valid = results.filter((r) => r.values);
  let created = 0;

  for (let start = 0; start < valid.length; start += BATCH_SIZE) {
    const batch = valid.slice(start, start + BATCH_SIZE);
    const { data: inserted, error } = await supabase
      .from("patients")
      .insert(batch.map((r) => ({ ...patientRowFromValues(r.values!, staff.clinic_id!), created_by: staff.id })))
      .select("id");

    if (error || !inserted || inserted.length !== batch.length) {
      // A batch fails as a whole (e.g. a duplicate added meanwhile); report it rather than guess which row.
      console.error("importPatients: patient batch insert failed", error);
      for (const r of batch) {
        skipped.push({ rowNumber: r.rowNumber, name: r.displayName, reasons: ["Couldn't save the patient. Please try again."] });
      }
      continue;
    }

    const clinical = await supabase.from("patient_clinical_info").insert(
      inserted.map((p, i) => ({
        patient_id: p.id,
        clinic_id: staff.clinic_id!,
        ...clinicalInfoRowFromValues(batch[i].values!),
        updated_by: staff.id,
      })),
    );
    const insurance = await supabase.from("patient_insurance").insert(
      inserted.map((p, i) => ({ patient_id: p.id, clinic_id: staff.clinic_id!, ...patientInsuranceRowFromValues(batch[i].values!) })),
    );
    if (clinical.error || insurance.error) {
      // Same rule as createPatient: no patient without their medical record row.
      console.error("importPatients: clinical/insurance insert failed", clinical.error ?? insurance.error);
      await supabase.from("patients").delete().in("id", inserted.map((p) => p.id));
      for (const r of batch) {
        skipped.push({ rowNumber: r.rowNumber, name: r.displayName, reasons: ["Couldn't save the patient's medical information. Please try again."] });
      }
      continue;
    }
    created += inserted.length;
  }

  if (created > 0) {
    await writeAuditLog(supabase, {
      clinicId: staff.clinic_id,
      actorId: staff.id,
      action: "patient.imported",
      entityType: "patient",
      changes: { count: created, skipped: skipped.length },
    });
    revalidatePath("/patients");
  }

  skipped.sort((a, b) => a.rowNumber - b.rowNumber);
  return { created, skipped };
}
