/** Database rows built from validated patient form values — shared by createPatient/updatePatient and the Excel import. */
import type { PatientFormValues } from "@/lib/patients/schema";

export function patientRowFromValues(values: PatientFormValues, clinicId: string) {
  return {
    clinic_id: clinicId,
    first_name: values.first_name,
    last_name: values.last_name,
    date_of_birth: values.date_of_birth ?? null,
    gender: values.gender ?? null,
    phone: values.phone ?? null,
    email: values.email ?? null,
    address: values.address ?? null,
    national_id: values.national_id ?? null,
    occupation: values.occupation ?? null,
    emergency_contact_name: values.emergency_contact_name ?? null,
    emergency_contact_phone: values.emergency_contact_phone ?? null,
    referral_source: values.referral_source ?? null,
    preferred_dentist_id: values.preferred_dentist_id ?? null,
    insurance_provider: values.insurance_provider ?? null,
    insurance_policy_number: values.insurance_policy_number ?? null,
    price_list_id: values.price_list_id ?? null,
    ...(values.branch_id ? { branch_id: values.branch_id } : {}),
  };
}

/**
 * patient_insurance (0032_insurance_foundation.sql) is a 1:1 extension
 * table, upserted alongside `patients` in the same action — identical shape
 * to clinicalInfoRowFromValues()/patient_clinical_info below. Kept separate
 * from the legacy insurance_provider/insurance_policy_number free-text
 * columns on `patients`, which this batch leaves untouched.
 */
export function patientInsuranceRowFromValues(values: PatientFormValues) {
  return {
    insurance_plan_id: values.insurance_plan_id ?? null,
    member_id: values.insurance_member_id ?? null,
    group_number: values.insurance_group_number ?? null,
  };
}

export function clinicalInfoRowFromValues(values: PatientFormValues) {
  return {
    allergies: values.allergies,
    current_medications: values.current_medications,
    medical_conditions: values.medical_conditions,
    is_pregnant: values.is_pregnant,
    is_smoker: values.is_smoker,
    has_hypertension: values.has_hypertension,
    has_diabetes: values.has_diabetes,
    has_heart_disease: values.has_heart_disease,
    has_bleeding_disorder: values.has_bleeding_disorder,
    chief_complaint: values.chief_complaint ?? null,
    notes: values.clinical_notes ?? null,
  };
}
