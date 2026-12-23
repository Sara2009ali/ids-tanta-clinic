import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getCurrentStaff } from "@/lib/auth/session";
import type { PatientInsurance, PatientSearchRow, PatientStatus } from "@/types/domain";

export interface PatientSearchParams {
  query?: string;
  gender?: string;
  status?: PatientStatus;
  doctorId?: string;
  sortBy?: "name" | "last_visit_at" | "status" | "created_at";
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface PatientSearchResult {
  rows: PatientSearchRow[];
  totalCount: number;
  page: number;
  pageSize: number;
}

/** Backs the patient list: search + filters + sort + pagination in one round trip. */
export async function searchPatients(params: PatientSearchParams = {}): Promise<PatientSearchResult> {
  const supabase = await createClient();
  const page = Math.max(params.page ?? 1, 1);
  const pageSize = params.pageSize ?? 20;

  const { data, error } = await supabase.rpc("search_patients", {
    p_query: params.query || undefined,
    p_gender: params.gender || undefined,
    p_status: params.status || undefined,
    p_doctor_id: params.doctorId || undefined,
    p_sort_by: params.sortBy ?? "created_at",
    p_sort_dir: params.sortDir ?? "desc",
    p_page: page,
    p_page_size: pageSize,
  });

  if (error) {
    console.error("searchPatients failed", error);
    return { rows: [], totalCount: 0, page, pageSize };
  }

  const rows = (data ?? []) as PatientSearchRow[];
  const totalCount = rows[0]?.total_count ?? 0;
  return { rows, totalCount, page, pageSize };
}

export async function getPatientById(id: string) {
  const supabase = await createClient();

  const [patientRes, clinicalInfoRes, alertsRes, filesRes, auditRes, priceListRes, insuranceRes] = await Promise.all([
    supabase.from("patients").select("*").eq("id", id).is("deleted_at", null).maybeSingle(),
    supabase.from("patient_clinical_info").select("*").eq("patient_id", id).maybeSingle(),
    supabase
      .from("patient_medical_alerts")
      .select("*")
      .eq("patient_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("patient_files").select("*").eq("patient_id", id).order("uploaded_at", { ascending: false }),
    supabase
      .from("audit_log")
      .select("*")
      .eq("entity_type", "patient")
      .eq("entity_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("patients").select("price_lists(id, name, is_default)").eq("id", id).maybeSingle(),
    supabase
      .from("patient_insurance")
      .select("*, insurance_plans(name, coverage_percent, insurers(name))")
      .eq("patient_id", id)
      .maybeSingle(),
  ]);

  if (!patientRes.data) return null;

  const priceList = (priceListRes.data as { price_lists: { id: string; name: string; is_default: boolean } | null } | null)
    ?.price_lists ?? null;

  const insuranceRow = insuranceRes.data as
    | (PatientInsurance & { insurance_plans: { name: string; coverage_percent: number; insurers: { name: string } } | null })
    | null;

  return {
    patient: patientRes.data,
    clinicalInfo: clinicalInfoRes.data,
    alerts: alertsRes.data ?? [],
    files: filesRes.data ?? [],
    auditEntries: auditRes.data ?? [],
    priceList,
    insurance: insuranceRow
      ? {
          insurancePlanId: insuranceRow.insurance_plan_id,
          memberId: insuranceRow.member_id,
          groupNumber: insuranceRow.group_number,
          planName: insuranceRow.insurance_plans?.name ?? null,
          insurerName: insuranceRow.insurance_plans?.insurers?.name ?? null,
          coveragePercent: insuranceRow.insurance_plans?.coverage_percent ?? null,
        }
      : null,
  };
}

export interface DoctorOption {
  id: string;
  full_name: string;
}

/** Doctors to choose from. Someone tied to a branch gets the doctors who work there (or everywhere). */
export async function listDoctors(): Promise<DoctorOption[]> {
  const supabase = await createClient();
  const branchId = (await getCurrentStaff())?.branch_id;
  let query = supabase
    .from("staff_profiles")
    .select("id, full_name")
    .eq("role", "doctor")
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("full_name");
  if (branchId) query = query.or(`branch_id.is.null,branch_id.eq.${branchId}`);
  const { data } = await query;

  return data ?? [];
}

/** Checks whether an active (non-deleted) patient already has this phone number in the clinic. */
export async function findPatientByPhone(clinicId: string, phone: string, excludePatientId?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("patients")
    .select("id, full_name")
    .eq("clinic_id", clinicId)
    .eq("phone", phone)
    .is("deleted_at", null);

  if (excludePatientId) {
    query = query.neq("id", excludePatientId);
  }

  const { data } = await query.maybeSingle();
  return data;
}

/** Checks whether an active (non-deleted) patient already has this national ID in the clinic. */
export async function findPatientByNationalId(clinicId: string, nationalId: string, excludePatientId?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("patients")
    .select("id, full_name")
    .eq("clinic_id", clinicId)
    .eq("national_id", nationalId)
    .is("deleted_at", null);

  if (excludePatientId) {
    query = query.neq("id", excludePatientId);
  }

  const { data } = await query.maybeSingle();
  return data;
}
