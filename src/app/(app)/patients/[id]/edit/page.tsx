import { notFound } from "next/navigation";
import { getPatientById, listDoctors } from "@/lib/patients/queries";
import { listPriceListOptions } from "@/lib/pricing/queries";
import { listInsurancePlanOptions } from "@/lib/insurance/queries";
import { PatientForm, type PatientFormDefaultValues } from "@/components/patients/patient-form";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { formatPatientName } from "@/lib/patients/utils";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { typography } from "@/lib/typography";
import { getTx } from "@/lib/i18n/server";

export default async function EditPatientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const tx = await getTx();
  await requirePermission(PERMISSIONS.PATIENTS_EDIT);

  const { id } = await params;

  const [result, doctors, priceLists, insurancePlans] = await Promise.all([
    getPatientById(id),
    listDoctors(),
    listPriceListOptions(),
    listInsurancePlanOptions(),
  ]);

  if (!result) {
    notFound();
  }

  const { patient, clinicalInfo, insurance } = result;

  const defaultValues: PatientFormDefaultValues = {
    first_name: patient.first_name,
    last_name: patient.last_name,
    date_of_birth: patient.date_of_birth,
    gender: patient.gender,
    phone: patient.phone,
    email: patient.email,
    address: patient.address,
    national_id: patient.national_id,
    occupation: patient.occupation,
    emergency_contact_name: patient.emergency_contact_name,
    emergency_contact_phone: patient.emergency_contact_phone,
    allergies: clinicalInfo?.allergies?.join(", ") ?? "",
    current_medications: clinicalInfo?.current_medications?.join(", ") ?? "",
    medical_conditions: clinicalInfo?.medical_conditions?.join(", ") ?? "",
    is_pregnant: clinicalInfo?.is_pregnant ?? false,
    is_smoker: clinicalInfo?.is_smoker ?? false,
    has_hypertension: clinicalInfo?.has_hypertension ?? false,
    has_diabetes: clinicalInfo?.has_diabetes ?? false,
    has_heart_disease: clinicalInfo?.has_heart_disease ?? false,
    has_bleeding_disorder: clinicalInfo?.has_bleeding_disorder ?? false,
    clinical_notes: clinicalInfo?.notes ?? "",
    chief_complaint: clinicalInfo?.chief_complaint ?? "",
    referral_source: patient.referral_source,
    preferred_dentist_id: patient.preferred_dentist_id,
    insurance_provider: patient.insurance_provider,
    insurance_policy_number: patient.insurance_policy_number,
    price_list_id: patient.price_list_id,
    branch_id: patient.branch_id,
    insurance_plan_id: insurance?.insurancePlanId ?? null,
    insurance_member_id: insurance?.memberId ?? null,
    insurance_group_number: insurance?.groupNumber ?? null,
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: tx("Patients"), href: "/patients" },
          { label: formatPatientName(patient), href: `/patients/${id}` },
          { label: tx("Edit") },
        ]}
      />

      <div>
        <h1 className={typography.pageTitle}>
          {tx("Edit Patient —")}{" "}{formatPatientName(patient)}
        </h1>
        <p className="text-sm text-muted-foreground">{tx("Update the patient's record.")}</p>
      </div>
      <PatientForm
        mode="edit"
        patientId={id}
        defaultValues={defaultValues}
        doctors={doctors}
        priceLists={priceLists}
        insurancePlans={insurancePlans}
      />
    </div>
  );
}
