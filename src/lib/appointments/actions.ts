"use server";

import { localizedFieldErrors, tr } from "@/lib/i18n/server-messages";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ensurePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { writeAuditLog } from "@/lib/audit/log";
import {
  appointmentFormSchema,
  appointmentFormValuesFromFormData,
  type AppointmentFormValues,
} from "@/lib/appointments/schema";
import { computeAvailabilityWindows, validateAppointment } from "@/lib/appointments/validation";
import { getChairBookingsForDay, getDoctorBookingsForDay, getDoctorScheduleInput } from "@/lib/appointments/queries";
import { getBranchContext } from "@/lib/branches/queries";
import type { AppointmentStatus } from "@/types/domain";

export interface AppointmentActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: boolean;
  appointmentId?: string;
}

const EXCLUSION_VIOLATION = "23P01";
const CHECK_VIOLATION = "23514";


function appointmentRowFromValues(
  values: AppointmentFormValues,
  clinicId: string,
  scheduledEnd: string,
  branchId: string | null,
) {
  return {
    clinic_id: clinicId,
    // null lets the database put it in the clinic's default branch.
    ...(branchId ? { branch_id: branchId } : {}),
    patient_id: values.patient_id,
    doctor_id: values.doctor_id,
    chair_id: values.chair_id ?? null,
    visit_type_id: values.visit_type_id,
    scheduled_start: values.scheduled_start,
    scheduled_end: scheduledEnd,
    priority: values.priority,
    is_emergency: values.is_emergency,
    chief_complaint: values.chief_complaint ?? null,
    notes: values.notes ?? null,
  };
}

/** Runs Module 4's business-rule checks against same-day bookings before ever touching the database. */
async function runConflictCheck(
  values: AppointmentFormValues,
  branchId: string | null,
  excludeAppointmentId?: string,
): Promise<{ valid: true; scheduledEnd: string } | { valid: false; error: string }> {
  const [doctorBookings, chairBookings, doctorSchedule] = await Promise.all([
    getDoctorBookingsForDay(values.doctor_id, values.scheduled_start),
    values.chair_id ? getChairBookingsForDay(values.chair_id, values.scheduled_start) : Promise.resolve([]),
    getDoctorScheduleInput(values.doctor_id, branchId),
  ]);

  // null = doctor has no schedule configured at all -> validateAppointment
  // falls back to its own DEFAULT_CLINIC_HOURS default, same as before
  // Doctor Schedule Management existed. A non-null (possibly empty) array
  // means the doctor's configured schedule is the authority instead.
  const availabilityWindows =
    computeAvailabilityWindows(values.scheduled_start, doctorSchedule) ?? undefined;

  // getDoctorBookingsForDay is queried for the *submitted* date, so when
  // editing without changing the date, the appointment's own pre-edit row
  // is right there in this same list — no extra query needed to look up
  // its original scheduled_start for the past-date exemption below.
  const originalScheduledStart = excludeAppointmentId
    ? doctorBookings.find((b) => b.id === excludeAppointmentId)?.scheduled_start
    : undefined;

  const result = validateAppointment({
    scheduledStart: values.scheduled_start,
    durationMinutes: values.duration_minutes,
    doctorBookings: doctorBookings.map((b) => ({
      id: b.id,
      scheduledStart: b.scheduled_start,
      scheduledEnd: b.scheduled_end,
    })),
    chairBookings: chairBookings.map((b) => ({
      id: b.id,
      scheduledStart: b.scheduled_start,
      scheduledEnd: b.scheduled_end,
    })),
    excludeAppointmentId,
    availabilityWindows,
    originalScheduledStart,
  });

  if (!result.valid) {
    return { valid: false, error: (await Promise.all(result.errors.map((message) => tr(message)))).join(" ") };
  }
  return { valid: true, scheduledEnd: result.scheduledEnd };
}

export async function createAppointment(formData: FormData): Promise<AppointmentActionState> {
  const authz = await ensurePermission(PERMISSIONS.APPOINTMENTS_CREATE);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const parsed = appointmentFormSchema.safeParse(appointmentFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }
  const values = parsed.data;

  const branchId = values.branch_id ?? (await getBranchContext()).defaultForNew;
  const conflictCheck = await runConflictCheck(values, branchId);
  if (!conflictCheck.valid) {
    return { error: await tr(conflictCheck.error) };
  }

  const supabase = await createClient();
  const { data: appointment, error } = await supabase
    .from("appointments")
    .insert({
      ...appointmentRowFromValues(values, staff.clinic_id, conflictCheck.scheduledEnd, branchId),
      created_by: staff.id,
    })
    .select()
    .single();

  if (error || !appointment) {
    if (error?.code === EXCLUSION_VIOLATION) {
      return { error: await tr("This doctor or chair was just booked for that time by someone else. Please pick another slot.") };
    }
    if (error?.code === CHECK_VIOLATION) {
      return { error: await tr("This chair is in another branch. Pick a chair from the appointment's branch.") };
    }
    console.error("createAppointment: insert failed", error);
    return { error: await tr("Couldn't save the appointment. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "appointment.created",
    entityType: "appointment",
    entityId: appointment.id,
  });

  revalidatePath("/dashboard");
  revalidatePath("/appointments");
  return { success: true, appointmentId: appointment.id };
}

export async function updateAppointment(
  appointmentId: string,
  formData: FormData,
): Promise<AppointmentActionState> {
  const authz = await ensurePermission(PERMISSIONS.APPOINTMENTS_EDIT);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const parsed = appointmentFormSchema.safeParse(appointmentFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }
  const values = parsed.data;

  const supabase = await createClient();
  let branchId = values.branch_id ?? null;
  if (!branchId) {
    const { data: current } = await supabase.from("appointments").select("branch_id").eq("id", appointmentId).maybeSingle();
    branchId = current?.branch_id ?? null;
  }
  const conflictCheck = await runConflictCheck(values, branchId, appointmentId);
  if (!conflictCheck.valid) {
    return { error: await tr(conflictCheck.error) };
  }

  const { error } = await supabase
    .from("appointments")
    .update({
      ...appointmentRowFromValues(values, staff.clinic_id, conflictCheck.scheduledEnd, branchId),
      updated_by: staff.id,
    })
    .eq("id", appointmentId);

  if (error) {
    if (error.code === EXCLUSION_VIOLATION) {
      return { error: await tr("This doctor or chair was just booked for that time by someone else. Please pick another slot.") };
    }
    if (error.code === CHECK_VIOLATION) {
      return { error: await tr("This chair is in another branch. Pick a chair from the appointment's branch.") };
    }
    console.error("updateAppointment: update failed", error);
    return { error: await tr("Couldn't save the appointment. Please try again.") };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: "appointment.updated",
    entityType: "appointment",
    entityId: appointmentId,
  });

  revalidatePath("/dashboard");
  revalidatePath("/appointments");
  return { success: true, appointmentId };
}

// Mirrors AppointmentRowActions' CHECK_IN_ELIGIBLE/COMPLETE_ELIGIBLE/
// CANCEL_INELIGIBLE sets, which only gate which one-click button makes
// sense to *show*. These are the server-side authority: the actual
// transition is only applied if the appointment's current status is still
// one of these when the UPDATE runs (see setAppointmentStatus below).
const CHECK_IN_FROM_STATUSES: AppointmentStatus[] = ["scheduled", "confirmed"];
const COMPLETE_FROM_STATUSES: AppointmentStatus[] = ["checked_in", "waiting", "in_treatment"];
const CANCEL_FROM_STATUSES: AppointmentStatus[] = ["scheduled", "confirmed", "checked_in", "waiting", "in_treatment"];

/**
 * Shared implementation for the Reception Workspace's one-click status
 * actions (check in / complete / cancel). The status update is conditioned
 * on the appointment's current status still being one of `fromStatuses` —
 * matched atomically in the same UPDATE via `.in("status", fromStatuses)`,
 * not a separate read-then-write — so two front-desk terminals racing on
 * the same appointment (e.g. one completing it while the other's stale
 * page still offers "Check in") can't silently flip it through an invalid
 * transition; the second, stale request now fails with a clear error
 * instead of being applied. The appointment_status_history row is written
 * automatically by the existing log_appointment_status_change() trigger
 * (0008_appointments.sql), so there's nothing extra to do here beyond the
 * update itself and the usual audit_log entry.
 */
async function setAppointmentStatus(
  appointmentId: string,
  status: AppointmentStatus,
  fromStatuses: AppointmentStatus[],
  permission: Parameters<typeof ensurePermission>[0],
  auditAction: string,
): Promise<AppointmentActionState> {
  const authz = await ensurePermission(permission);
  if (!authz.ok) {
    return { error: await tr(authz.error) };
  }
  const staff = authz.staff;
  if (!staff.clinic_id) {
    return { error: await tr("Your account isn't assigned to a clinic yet.") };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .update({ status, updated_by: staff.id })
    .eq("id", appointmentId)
    .in("status", fromStatuses)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error(`${auditAction}: update failed`, error);
    return { error: await tr("Couldn't update the appointment. Please try again.") };
  }
  if (!data) {
    return {
      error: await tr("This appointment's status has already changed — someone else may have updated it. Please refresh and try again."),
    };
  }

  await writeAuditLog(supabase, {
    clinicId: staff.clinic_id,
    actorId: staff.id,
    action: auditAction,
    entityType: "appointment",
    entityId: appointmentId,
  });

  revalidatePath("/dashboard");
  revalidatePath("/appointments");
  return { success: true, appointmentId };
}

export async function checkInAppointment(appointmentId: string): Promise<AppointmentActionState> {
  return setAppointmentStatus(
    appointmentId,
    "checked_in",
    CHECK_IN_FROM_STATUSES,
    PERMISSIONS.APPOINTMENTS_EDIT,
    "appointment.checked_in",
  );
}

export async function completeAppointment(appointmentId: string): Promise<AppointmentActionState> {
  return setAppointmentStatus(
    appointmentId,
    "completed",
    COMPLETE_FROM_STATUSES,
    PERMISSIONS.APPOINTMENTS_EDIT,
    "appointment.completed",
  );
}

/**
 * Gated by appointments.cancel rather than appointments.edit like the
 * other status actions. RLS's "authorized staff can update appointments"
 * policy enforces the same distinction underneath as of
 * 0013_appointments_cancel_permission_fix.sql — a transition to
 * 'cancelled' requires appointments.cancel in addition to the base
 * appointments.edit every update needs, mirroring how the patients update
 * policy conditionally requires patients.delete.
 */
export async function cancelAppointmentStatus(appointmentId: string): Promise<AppointmentActionState> {
  return setAppointmentStatus(
    appointmentId,
    "cancelled",
    CANCEL_FROM_STATUSES,
    PERMISSIONS.APPOINTMENTS_CANCEL,
    "appointment.cancelled",
  );
}
