"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { createPatient, updatePatient } from "@/lib/patients/actions";
import { calculateAge, MEDICAL_FLAG_KEYS } from "@/lib/patients/utils";
import { useEnumLabels } from "@/components/enum-label";
import { useTranslation, useTx } from "@/components/locale-provider";
import { useBranches } from "@/components/branches/branch-provider";
import { toLocalDateTimeInputs } from "@/lib/appointments/default-slot";
import type { DoctorOption } from "@/lib/patients/queries";
import type { PriceListOption } from "@/lib/pricing/queries";
import type { InsurancePlanOption } from "@/lib/insurance/queries";
import { DoctorSelect } from "@/components/patients/doctor-select";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface PatientFormDefaultValues {
  first_name?: string | null;
  last_name?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  national_id?: string | null;
  occupation?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  allergies?: string | null;
  current_medications?: string | null;
  medical_conditions?: string | null;
  is_pregnant?: boolean | null;
  is_smoker?: boolean | null;
  has_hypertension?: boolean | null;
  has_diabetes?: boolean | null;
  has_heart_disease?: boolean | null;
  has_bleeding_disorder?: boolean | null;
  clinical_notes?: string | null;
  chief_complaint?: string | null;
  referral_source?: string | null;
  preferred_dentist_id?: string | null;
  insurance_provider?: string | null;
  insurance_policy_number?: string | null;
  price_list_id?: string | null;
  insurance_plan_id?: string | null;
  insurance_member_id?: string | null;
  insurance_group_number?: string | null;
  branch_id?: string | null;
}

interface PatientFormProps {
  mode: "create" | "edit";
  patientId?: string;
  defaultValues?: PatientFormDefaultValues;
  doctors: DoctorOption[];
  priceLists: PriceListOption[];
  insurancePlans: InsurancePlanOption[];
}

// Base UI's Select can't take "" as an item value (reserved for "no
// selection"), same reason invoice-form-sheet/treatment-plan-item-dialog use
// sentinel values instead — normalized back to "unset" in handleSubmit below
// before formData ever reaches patientFormSchema.
const NO_PRICE_LIST = "__default__";
const NO_INSURANCE_PLAN = "__none__";

export function PatientForm({ mode, patientId, defaultValues, doctors, priceLists, insurancePlans }: PatientFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [dateOfBirth, setDateOfBirth] = useState(defaultValues?.date_of_birth ?? "");

  const age = calculateAge(dateOfBirth);
  const t = useTranslation().patients.form;
  const enumLabelMaps = useEnumLabels();
  const tx = useTx();
  const { branches, defaultForNew, multiBranch } = useBranches();
  const branchItems = Object.fromEntries(branches.map((b) => [b.id, b.name]));
  const genderItems = enumLabelMaps.gender;

  function handleSubmit(formData: FormData) {
    if (formData.get("price_list_id") === NO_PRICE_LIST) formData.set("price_list_id", "");
    if (formData.get("insurance_plan_id") === NO_INSURANCE_PLAN) formData.set("insurance_plan_id", "");

    startTransition(async () => {
      const result =
        mode === "create" ? await createPatient(formData) : await updatePatient(patientId!, formData);

      if (result.error) {
        toast.error(result.error);
        setFieldErrors(result.fieldErrors ?? {});
      } else {
        toast.success(mode === "create" ? t.createdToast : t.updatedToast);
        router.push(`/patients/${result.patientId}`);
      }
    });
  }

  return (
    <form action={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t.personalTitle}</CardTitle>
          <CardDescription>{t.personalDescription}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FormField label={t.firstName} htmlFor="first_name" required error={fieldErrors.first_name}>
            <Input
              id="first_name"
              name="first_name"
              required
              defaultValue={defaultValues?.first_name ?? ""}
              aria-invalid={!!fieldErrors.first_name}
            />
          </FormField>
          <FormField label={t.lastName} htmlFor="last_name" required error={fieldErrors.last_name}>
            <Input
              id="last_name"
              name="last_name"
              required
              defaultValue={defaultValues?.last_name ?? ""}
              aria-invalid={!!fieldErrors.last_name}
            />
          </FormField>
          <FormField label={t.dateOfBirth} htmlFor="date_of_birth" error={fieldErrors.date_of_birth}>
            <div className="flex items-center gap-3">
              <Input
                id="date_of_birth"
                name="date_of_birth"
                type="date"
                value={dateOfBirth ?? ""}
                onChange={(event) => setDateOfBirth(event.target.value)}
                max={toLocalDateTimeInputs(new Date()).date}
                className="flex-1"
                aria-invalid={!!fieldErrors.date_of_birth}
              />
              {age !== null && (
                <span className="whitespace-nowrap text-sm text-muted-foreground">{t.age.replace("{age}", String(age))}</span>
              )}
            </div>
          </FormField>
          <FormField label={t.gender} htmlFor="gender" error={fieldErrors.gender}>
            <Select
              name="gender"
              items={genderItems}
              defaultValue={defaultValues?.gender ?? undefined}
            >
              <SelectTrigger id="gender" className="w-full">
                <SelectValue placeholder={t.selectGender} />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(genderItems).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          {multiBranch && (
            <FormField label={tx("Branch")} htmlFor="patient_branch" error={fieldErrors.branch_id}>
              <Select name="branch_id" items={branchItems} defaultValue={defaultValues?.branch_id ?? defaultForNew ?? undefined}>
                <SelectTrigger id="patient_branch" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          )}
          <FormField label={t.phone} htmlFor="phone" error={fieldErrors.phone}>
            <Input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={defaultValues?.phone ?? ""}
              aria-invalid={!!fieldErrors.phone}
            />
          </FormField>
          <FormField label={t.email} htmlFor="email" error={fieldErrors.email}>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={defaultValues?.email ?? ""}
              aria-invalid={!!fieldErrors.email}
            />
          </FormField>
          <FormField label={t.address} htmlFor="address" error={fieldErrors.address} className="sm:col-span-2">
            <Input id="address" name="address" defaultValue={defaultValues?.address ?? ""} />
          </FormField>
          <FormField label={t.nationalId} htmlFor="national_id" error={fieldErrors.national_id}>
            <Input id="national_id" name="national_id" defaultValue={defaultValues?.national_id ?? ""} />
          </FormField>
          <FormField label={t.occupation} htmlFor="occupation" error={fieldErrors.occupation}>
            <Input id="occupation" name="occupation" defaultValue={defaultValues?.occupation ?? ""} />
          </FormField>
          <FormField
            label={t.emergencyContactName}
            htmlFor="emergency_contact_name"
            error={fieldErrors.emergency_contact_name}
          >
            <Input
              id="emergency_contact_name"
              name="emergency_contact_name"
              defaultValue={defaultValues?.emergency_contact_name ?? ""}
            />
          </FormField>
          <FormField
            label={t.emergencyContactPhone}
            htmlFor="emergency_contact_phone"
            error={fieldErrors.emergency_contact_phone}
          >
            <Input
              id="emergency_contact_phone"
              name="emergency_contact_phone"
              type="tel"
              defaultValue={defaultValues?.emergency_contact_phone ?? ""}
            />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.medicalTitle}</CardTitle>
          <CardDescription>{t.medicalDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label={t.allergies} htmlFor="allergies">
              <Input
                id="allergies"
                name="allergies"
                placeholder={t.allergiesPlaceholder}
                defaultValue={defaultValues?.allergies ?? ""}
              />
            </FormField>
            <FormField label={t.currentMedications} htmlFor="current_medications">
              <Input
                id="current_medications"
                name="current_medications"
                placeholder={t.currentMedicationsPlaceholder}
                defaultValue={defaultValues?.current_medications ?? ""}
              />
            </FormField>
            <FormField label={t.medicalConditions} htmlFor="medical_conditions">
              <Input
                id="medical_conditions"
                name="medical_conditions"
                placeholder={t.medicalConditionsPlaceholder}
                defaultValue={defaultValues?.medical_conditions ?? ""}
              />
            </FormField>
          </div>

          <div className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2 lg:grid-cols-3">
            {MEDICAL_FLAG_KEYS.map((key) => (
              <div key={key} className="flex items-center gap-2">
                <Checkbox id={key} name={key} defaultChecked={defaultValues?.[key] ?? false} />
                <Label htmlFor={key} className="font-normal">
                  {enumLabelMaps.medicalFlag[key]}
                </Label>
              </div>
            ))}
          </div>

          <FormField label={t.notes} htmlFor="clinical_notes">
            <Textarea id="clinical_notes" name="clinical_notes" defaultValue={defaultValues?.clinical_notes ?? ""} />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.dentalTitle}</CardTitle>
          <CardDescription>{t.dentalDescription}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FormField label={t.chiefComplaint} htmlFor="chief_complaint" className="sm:col-span-2">
            <Textarea
              id="chief_complaint"
              name="chief_complaint"
              defaultValue={defaultValues?.chief_complaint ?? ""}
            />
          </FormField>
          <FormField label={t.referralSource} htmlFor="referral_source">
            <Input
              id="referral_source"
              name="referral_source"
              defaultValue={defaultValues?.referral_source ?? ""}
            />
          </FormField>
          <FormField label={t.preferredDentist} htmlFor="preferred_dentist_id">
            <DoctorSelect doctors={doctors} defaultValue={defaultValues?.preferred_dentist_id} />
          </FormField>
          <FormField label={t.insuranceProvider} htmlFor="insurance_provider">
            <Input
              id="insurance_provider"
              name="insurance_provider"
              defaultValue={defaultValues?.insurance_provider ?? ""}
            />
          </FormField>
          <FormField label={t.insurancePolicyNumber} htmlFor="insurance_policy_number">
            <Input
              id="insurance_policy_number"
              name="insurance_policy_number"
              defaultValue={defaultValues?.insurance_policy_number ?? ""}
            />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.pricingTitle}</CardTitle>
          <CardDescription>{t.pricingDescription}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={t.priceList}
            htmlFor="price_list_id"
            description={t.priceListDescription}
          >
            <Select
              name="price_list_id"
              items={{
                [NO_PRICE_LIST]: t.clinicDefaultPriceList,
                ...Object.fromEntries(priceLists.filter((list) => !list.is_default).map((list) => [list.id, list.name])),
              }}
              defaultValue={defaultValues?.price_list_id ?? NO_PRICE_LIST}
            >
              <SelectTrigger id="price_list_id" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_PRICE_LIST}>{t.clinicDefaultPriceList}</SelectItem>
                {priceLists
                  .filter((list) => !list.is_default)
                  .map((list) => (
                    <SelectItem key={list.id} value={list.id}>
                      {list.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField label={t.insurancePlan} htmlFor="insurance_plan_id">
            <Select
              name="insurance_plan_id"
              items={{
                [NO_INSURANCE_PLAN]: t.noInsurancePlan,
                ...Object.fromEntries(insurancePlans.map((plan) => [plan.id, `${plan.insurer_name} — ${plan.name}`])),
              }}
              defaultValue={defaultValues?.insurance_plan_id ?? NO_INSURANCE_PLAN}
            >
              <SelectTrigger id="insurance_plan_id" className="w-full">
                <SelectValue placeholder={insurancePlans.length ? t.selectPlan : t.noPlansYet} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_INSURANCE_PLAN}>{t.noInsurancePlan}</SelectItem>
                {insurancePlans.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.insurer_name} — {plan.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField label={t.memberId} htmlFor="insurance_member_id">
            <Input
              id="insurance_member_id"
              name="insurance_member_id"
              defaultValue={defaultValues?.insurance_member_id ?? ""}
            />
          </FormField>
          <FormField label={t.groupNumber} htmlFor="insurance_group_number">
            <Input
              id="insurance_group_number"
              name="insurance_group_number"
              defaultValue={defaultValues?.insurance_group_number ?? ""}
            />
          </FormField>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {t.uploadsHint}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()} disabled={pending}>
            {t.cancel}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {mode === "create" ? t.create : t.save}
          </Button>
        </div>
      </div>
    </form>
  );
}
