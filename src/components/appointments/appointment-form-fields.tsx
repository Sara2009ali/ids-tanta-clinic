"use client";

import { useMemo, useState } from "react";

import { calculateEndTime } from "@/lib/appointments/validation";
import { defaultAppointmentSlot } from "@/lib/appointments/default-slot";
import type { Chair, VisitType } from "@/types/domain";
import type { DoctorOption } from "@/lib/patients/queries";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DoctorSelect } from "@/components/patients/doctor-select";
import { ChairSelect } from "@/components/appointments/chair-select";
import { VisitTypeSelect } from "@/components/appointments/visit-type-select";
import { PatientPicker, type SelectedPatient } from "@/components/appointments/patient-picker";
import { useTranslation, useLocale, useTx } from "@/components/locale-provider";
import { intlLocale } from "@/lib/i18n/format";
import { useBranches } from "@/components/branches/branch-provider";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

export interface AppointmentFormFieldsProps {
  doctors: DoctorOption[];
  chairs: Chair[];
  visitTypes: VisitType[];
  fieldErrors: Record<string, string>;
  defaultPatient?: SelectedPatient | null;
  defaultDoctorId?: string;
  defaultChairId?: string | null;
  /** Edit mode: the appointment's branch. Create mode uses the current/default branch. */
  defaultBranchId?: string | null;
  defaultVisitTypeId?: string;
  /** YYYY-MM-DD. Omit for create mode's default (see defaultAppointmentSlot). */
  defaultScheduledDate?: string;
  /** HH:MM. Omit for create mode's default (see defaultAppointmentSlot). */
  defaultScheduledTime?: string;
  defaultDurationMinutes?: number;
  defaultPriority?: string;
  defaultIsEmergency?: boolean;
  defaultChiefComplaint?: string;
  defaultNotes?: string;
}

/**
 * Every field row shared by the "New Appointment" and "Edit Appointment"
 * sheets — extracted from what used to be AppointmentFormSheet's inline JSX
 * so both sheets stay in sync without duplicating ~150 lines of markup.
 * Renders only the fields, not the enclosing <form>, Sheet chrome, or
 * submit/cancel buttons — those differ per caller and stay there.
 */
export function AppointmentFormFields({
  doctors,
  chairs,
  visitTypes,
  fieldErrors,
  defaultPatient = null,
  defaultDoctorId,
  defaultChairId,
  defaultBranchId,
  defaultVisitTypeId,
  defaultScheduledDate,
  defaultScheduledTime,
  defaultDurationMinutes = 30,
  defaultPriority = "normal",
  defaultIsEmergency = false,
  defaultChiefComplaint = "",
  defaultNotes = "",
}: AppointmentFormFieldsProps) {
  const { locale } = useLocale();
  const t = useTranslation().appointments.form;
  const [patient, setPatient] = useState<SelectedPatient | null>(defaultPatient);
  const tx = useTx();
  const { branches, defaultForNew, multiBranch } = useBranches();
  const [branchId, setBranchId] = useState<string | null>(defaultBranchId ?? defaultForNew);
  // Chairs belong to a branch: only offer the chosen branch's chairs.
  const branchChairs = multiBranch && branchId ? chairs.filter((chair) => chair.branch_id === branchId) : chairs;
  const chairDefault = branchChairs.some((chair) => chair.id === defaultChairId) ? defaultChairId : null;

  const initialSlot = useMemo(
    () =>
      defaultScheduledDate && defaultScheduledTime
        ? { date: defaultScheduledDate, time: defaultScheduledTime }
        : defaultAppointmentSlot(),
    [defaultScheduledDate, defaultScheduledTime],
  );
  const [scheduledDate, setScheduledDate] = useState(initialSlot.date);
  const [scheduledTime, setScheduledTime] = useState(initialSlot.time);
  const [durationMinutes, setDurationMinutes] = useState(defaultDurationMinutes);

  const endsAtLabel = useMemo(() => {
    if (!scheduledDate || !scheduledTime || !durationMinutes) return null;
    const startDate = new Date(`${scheduledDate}T${scheduledTime}`);
    if (Number.isNaN(startDate.getTime())) return null;
    const endIso = calculateEndTime(startDate.toISOString(), durationMinutes);
    return new Date(endIso).toLocaleTimeString(intlLocale(locale), { hour: "2-digit", minute: "2-digit" });
  }, [scheduledDate, scheduledTime, durationMinutes, locale]);

  function handleVisitTypeChange(visitTypeId: string) {
    const visitType = visitTypes.find((item) => item.id === visitTypeId);
    if (visitType) {
      setDurationMinutes(visitType.default_duration_minutes);
    }
  }

  return (
    <>
      <div className="space-y-2">
        <Label>
          {t.patientLabel} <span aria-hidden="true">*</span>
        </Label>
        <PatientPicker value={patient} onChange={setPatient} error={fieldErrors.patient_id} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="doctor_id">
          {t.doctorLabel} <span aria-hidden="true">*</span>
        </Label>
        <DoctorSelect doctors={doctors} defaultValue={defaultDoctorId} id="doctor_id" name="doctor_id" />
        <FieldError message={fieldErrors.doctor_id} />
      </div>

      {multiBranch && (
        <div className="space-y-2">
          <Label htmlFor="branch_id">
            {tx("Branch")} <span aria-hidden="true">*</span>
          </Label>
          <Select
            name="branch_id"
            items={Object.fromEntries(branches.map((b) => [b.id, b.name]))}
            value={branchId ?? undefined}
            onValueChange={(value) => value && setBranchId(value)}
          >
            <SelectTrigger id="branch_id" className="w-full">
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
          <FieldError message={fieldErrors.branch_id} />
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="chair_id">{t.chairLabel}</Label>
        <ChairSelect
          key={branchId ?? "all"}
          chairs={branchChairs}
          defaultValue={chairDefault}
          id="chair_id"
          name="chair_id"
          unassignedLabel={t.chairUnassigned}
        />
        <FieldError message={fieldErrors.chair_id} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="visit_type_id">
          {t.visitTypeLabel} <span aria-hidden="true">*</span>
        </Label>
        <VisitTypeSelect
          visitTypes={visitTypes}
          defaultValue={defaultVisitTypeId}
          id="visit_type_id"
          name="visit_type_id"
          onValueChange={handleVisitTypeChange}
          placeholder={t.visitTypePlaceholder}
          emptyPlaceholder={t.visitTypeEmpty}
        />
        <FieldError message={fieldErrors.visit_type_id} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="scheduled_date">
            {t.dateLabel} <span aria-hidden="true">*</span>
          </Label>
          <Input
            id="scheduled_date"
            name="scheduled_date"
            type="date"
            value={scheduledDate}
            onChange={(event) => setScheduledDate(event.target.value)}
            aria-invalid={!!fieldErrors.scheduled_date}
          />
          <FieldError message={fieldErrors.scheduled_date} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="scheduled_time">
            {t.timeLabel} <span aria-hidden="true">*</span>
          </Label>
          <Input
            id="scheduled_time"
            name="scheduled_time"
            type="time"
            value={scheduledTime}
            onChange={(event) => setScheduledTime(event.target.value)}
            aria-invalid={!!fieldErrors.scheduled_time}
          />
          <FieldError message={fieldErrors.scheduled_time} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="duration_minutes">
          {t.durationLabel} <span aria-hidden="true">*</span>
        </Label>
        <Input
          id="duration_minutes"
          name="duration_minutes"
          type="number"
          min={5}
          max={480}
          step={5}
          value={durationMinutes}
          onChange={(event) => setDurationMinutes(Number(event.target.value))}
          aria-invalid={!!fieldErrors.duration_minutes}
        />
        {endsAtLabel && (
          <p className="text-xs text-muted-foreground">{t.endsAtLabel.replace("{time}", endsAtLabel)}</p>
        )}
        <FieldError message={fieldErrors.duration_minutes} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="priority">{t.priorityLabel}</Label>
        <Select
          name="priority"
          items={{ normal: t.priorityNormal, high: t.priorityHigh, urgent: t.priorityUrgent }}
          defaultValue={defaultPriority}
        >
          <SelectTrigger id="priority" className="w-full">
            <SelectValue placeholder={t.priorityLabel} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="normal">{t.priorityNormal}</SelectItem>
            <SelectItem value="high">{t.priorityHigh}</SelectItem>
            <SelectItem value="urgent">{t.priorityUrgent}</SelectItem>
          </SelectContent>
        </Select>
        <FieldError message={fieldErrors.priority} />
      </div>

      <div className="flex items-center gap-2">
        <Checkbox id="is_emergency" name="is_emergency" defaultChecked={defaultIsEmergency} />
        <Label htmlFor="is_emergency" className="font-normal">
          {t.emergencyLabel}
        </Label>
      </div>

      <div className="space-y-2">
        <Label htmlFor="chief_complaint">{t.chiefComplaintLabel}</Label>
        <Textarea id="chief_complaint" name="chief_complaint" defaultValue={defaultChiefComplaint} />
        <FieldError message={fieldErrors.chief_complaint} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">{t.notesLabel}</Label>
        <Textarea id="notes" name="notes" defaultValue={defaultNotes} />
        <FieldError message={fieldErrors.notes} />
      </div>
    </>
  );
}
