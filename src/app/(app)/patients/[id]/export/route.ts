import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensurePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { writeAuditLog } from "@/lib/audit/log";

/**
 * Downloads everything the clinic holds about one patient as JSON — the
 * patient's right to a copy of their data (Egypt PDPL). Admins only
 * (patients.privacy); every download is written to the audit log.
 * File contents aren't included, only the list of files.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const authz = await ensurePermission(PERMISSIONS.PATIENTS_PRIVACY);
  if (!authz.ok || !authz.staff.clinic_id) {
    return new Response("Forbidden", { status: 403 });
  }
  const staff = authz.staff;
  const clinicId = authz.staff.clinic_id;
  const supabase = await createClient();

  const { data: patient } = await supabase.from("patients").select("*").eq("id", id).maybeSingle();
  if (!patient) {
    return new Response("Not found", { status: 404 });
  }

  const byPatient = <T extends string>(table: T) =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase.from(table as any) as any).select("*").eq("patient_id", id) as Promise<{ data: Record<string, unknown>[] | null }>;

  const [
    clinicalInfo,
    alerts,
    clinicalNotes,
    insurance,
    consents,
    toothState,
    toothEvents,
    treatmentPlans,
    treatmentRecords,
    appointments,
    invoices,
    recalls,
    files,
    clinic,
  ] = await Promise.all([
    byPatient("patient_clinical_info"),
    byPatient("patient_medical_alerts"),
    byPatient("patient_clinical_notes"),
    byPatient("patient_insurance"),
    byPatient("patient_consents"),
    byPatient("patient_tooth_state"),
    byPatient("patient_tooth_events"),
    byPatient("treatment_plans"),
    byPatient("treatment_records"),
    byPatient("appointments"),
    byPatient("invoices"),
    byPatient("recalls"),
    supabase.from("patient_files").select("file_type, description, uploaded_at").eq("patient_id", id),
    supabase.from("clinics").select("name").eq("id", clinicId).maybeSingle(),
  ]);

  const invoiceIds = (invoices.data ?? []).map((row) => row.id as string);
  const planIds = (treatmentPlans.data ?? []).map((row) => row.id as string);
  const [invoiceItems, payments, installments, planItems] = await Promise.all([
    invoiceIds.length ? supabase.from("invoice_items").select("*").in("invoice_id", invoiceIds) : { data: [] },
    invoiceIds.length ? supabase.from("payments").select("*").in("invoice_id", invoiceIds) : { data: [] },
    invoiceIds.length ? supabase.from("invoice_installments").select("*").in("invoice_id", invoiceIds) : { data: [] },
    planIds.length ? supabase.from("treatment_plan_items").select("*").in("treatment_plan_id", planIds) : { data: [] },
  ]);

  const withoutClinic = <T extends Record<string, unknown>>(row: T) => {
    const copy: Record<string, unknown> = { ...row };
    delete copy.clinic_id;
    return copy;
  };
  const strip = (rows: Record<string, unknown>[] | null | undefined) => (rows ?? []).map(withoutClinic);
  const patientData = withoutClinic(patient);

  const body = {
    exported_at: new Date().toISOString(),
    clinic: clinic.data?.name ?? null,
    patient: patientData,
    clinical_info: strip(clinicalInfo.data)[0] ?? null,
    medical_alerts: strip(alerts.data),
    clinical_notes: strip(clinicalNotes.data),
    insurance: strip(insurance.data)[0] ?? null,
    consents: strip(consents.data),
    dental_chart: { teeth: strip(toothState.data), history: strip(toothEvents.data) },
    treatment_plans: strip(treatmentPlans.data).map((plan) => ({
      ...plan,
      items: strip((planItems.data ?? []).filter((item) => item.treatment_plan_id === plan.id)),
    })),
    treatments: strip(treatmentRecords.data),
    appointments: strip(appointments.data),
    invoices: strip(invoices.data).map((invoice) => ({
      ...invoice,
      items: strip((invoiceItems.data ?? []).filter((item) => item.invoice_id === invoice.id)),
      payments: strip((payments.data ?? []).filter((item) => item.invoice_id === invoice.id)),
      installments: strip((installments.data ?? []).filter((item) => item.invoice_id === invoice.id)),
    })),
    recalls: strip(recalls.data),
    files: files.data ?? [],
  };

  await writeAuditLog(supabase, {
    clinicId,
    actorId: staff.id,
    action: "patient.exported",
    entityType: "patient",
    entityId: id,
  });

  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="patient-${patient.patient_number}-data.json"`,
      "Cache-Control": "no-store",
    },
  });
}
