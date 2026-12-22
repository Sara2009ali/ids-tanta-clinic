import "server-only";

import { createClient } from "@/lib/supabase/server";
import { currentBranchId } from "@/lib/branches/queries";
import type { AppointmentStatus, Chair, DoctorScheduleException, DoctorVacation, DoctorWeeklyHours, VisitType } from "@/types/domain";
import type { DoctorScheduleInput } from "@/lib/appointments/validation";

/** Active (non-inactive) visit types for the current clinic, for the booking dialog's dropdown. */
export async function listVisitTypes(): Promise<VisitType[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("visit_types")
    .select("*")
    .eq("is_active", true)
    .order("name");

  return data ?? [];
}

/** Active chairs for the current clinic, for the booking dialog's dropdown. */
export async function listChairs(): Promise<Chair[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("chairs")
    .select("*")
    .eq("is_active", true)
    .order("label");

  return data ?? [];
}

export interface VisitTypeForManagement extends VisitType {
  clinic_name: string | null;
}

/**
 * Every visit type (active and disabled) with its clinic's name joined in,
 * for the Visit Types Management page. Distinct from `listVisitTypes()` —
 * that one stays exactly as-is for the booking dropdown, which must only
 * ever offer active procedures. Mirrors `listChairsForManagement()` exactly.
 */
export async function listVisitTypesForManagement(): Promise<VisitTypeForManagement[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("visit_types")
    .select("*, clinics ( name )")
    .order("name");

  if (error) {
    console.error("listVisitTypesForManagement failed", error);
    return [];
  }

  return ((data ?? []) as unknown as (VisitType & { clinics: { name: string } | null })[]).map((row) => {
    const { clinics, ...visitType } = row;
    return { ...visitType, clinic_name: clinics?.name ?? null };
  });
}

export interface ChairForManagement extends Chair {
  clinic_name: string | null;
}

/**
 * Every chair (active and disabled) with its clinic's name joined in, for
 * the Chair Management page. Distinct from `listChairs()` — that one stays
 * exactly as-is for the booking dropdown, which must only ever offer
 * active chairs. Ordered by label; that display order is also this list's
 * "Order" column position (see chairs-manager.tsx) — no separate stored
 * ordering field exists or is needed for Phase 3B's Chair Management scope.
 */
export async function listChairsForManagement(): Promise<ChairForManagement[]> {
  const [supabase, branchId] = await Promise.all([createClient(), currentBranchId()]);
  let query = supabase.from("chairs").select("*, clinics ( name )");
  if (branchId) query = query.eq("branch_id", branchId);
  const { data, error } = await query.order("label");

  if (error) {
    console.error("listChairsForManagement failed", error);
    return [];
  }

  return ((data ?? []) as unknown as (Chair & { clinics: { name: string } | null })[]).map((row) => {
    const { clinics, ...chair } = row;
    return { ...chair, clinic_name: clinics?.name ?? null };
  });
}

function startOfTodayIso(): string {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start.toISOString();
}

function startOfTomorrowIso(): string {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() + 1);
  return start.toISOString();
}

export interface DashboardCounts {
  todayTotal: number;
  waiting: number;
  inTreatment: number;
  completedToday: number;
  cancelledToday: number;
  noShowToday: number;
  newPatientsToday: number;
  /** Today's appointments currently in status 'checked_in' (Reception Workspace). */
  checkedIn: number;
  /** Active chairs minus chairs with a today's appointment currently 'in_treatment' (Reception Workspace). */
  availableChairsCount: number;
}

/**
 * Reception Dashboard + Reception Workspace stat cards.
 *
 * Every count below derives from a single fetch of today's appointments
 * (status + chair_id only) instead of one `COUNT` round trip per status —
 * this used to be 8 separate queries against the same date range, now it's
 * one query plus the two counts that come from different tables entirely.
 */
export async function getDashboardCounts(): Promise<DashboardCounts> {
  const [supabase, branchId] = await Promise.all([createClient(), currentBranchId()]);
  let appointmentsQuery = supabase.from("appointments").select("status, chair_id");
  let chairsQuery = supabase.from("chairs").select("*", { count: "exact", head: true });
  if (branchId) {
    appointmentsQuery = appointmentsQuery.eq("branch_id", branchId);
    chairsQuery = chairsQuery.eq("branch_id", branchId);
  }
  const todayStart = startOfTodayIso();
  const todayEnd = startOfTomorrowIso();

  const [todaysAppointmentsRes, newPatientsToday, totalActiveChairs] = await Promise.all([
    appointmentsQuery
      .gte("scheduled_start", todayStart)
      .lt("scheduled_start", todayEnd),
    supabase
      .from("patients")
      .select("*", { count: "exact", head: true })
      .gte("created_at", todayStart)
      .lt("created_at", todayEnd)
      .then((res) => res.count ?? 0),
    chairsQuery
      .eq("is_active", true)
      .then((res) => res.count ?? 0),
  ]);

  const todaysAppointments =
    (todaysAppointmentsRes.data as { status: AppointmentStatus; chair_id: string | null }[] | null) ?? [];
  const countFor = (status: AppointmentStatus) =>
    todaysAppointments.filter((row) => row.status === status).length;

  const occupiedChairCount = new Set(
    todaysAppointments
      .filter((row) => row.status === "in_treatment" && row.chair_id)
      .map((row) => row.chair_id),
  ).size;
  const availableChairsCount = Math.max(0, totalActiveChairs - occupiedChairCount);

  return {
    todayTotal: todaysAppointments.length,
    waiting: countFor("waiting"),
    inTreatment: countFor("in_treatment"),
    completedToday: countFor("completed"),
    cancelledToday: countFor("cancelled"),
    noShowToday: countFor("no_show"),
    newPatientsToday,
    checkedIn: countFor("checked_in"),
    availableChairsCount,
  };
}

export interface ScheduleRow {
  id: string;
  scheduled_start: string;
  scheduled_end: string;
  status: AppointmentStatus;
  priority: string;
  is_emergency: boolean;
  patient_id: string;
  patient_name: string;
  doctor_id: string;
  doctor_name: string;
  chair_id: string | null;
  chair_label: string | null;
  branch_id: string;
  branch_name: string | null;
  visit_type_id: string;
  visit_type_name: string;
  visit_type_color: string;
  /** The linked procedure's *current* catalog price — there's no separate "price at booking time" concept, appointments never stored one. Only needed by the Reception Workspace's Create Invoice action. */
  visit_type_price: number;
  /** Only needed by the Reception Workspace's edit sheet; every other consumer ignores these. */
  chief_complaint: string | null;
  notes: string | null;
}

interface ScheduleQueryRow {
  id: string;
  scheduled_start: string;
  scheduled_end: string;
  status: AppointmentStatus;
  priority: string;
  is_emergency: boolean;
  patient_id: string;
  doctor_id: string;
  chair_id: string | null;
  visit_type_id: string;
  chief_complaint: string | null;
  notes: string | null;
  patients: { full_name: string } | null;
  staff_profiles: { full_name: string } | null;
  chairs: { label: string } | null;
  branch_id: string;
  branches: { name: string } | null;
  visit_types: { name: string; color: string; price: number } | null;
}

// Shared by getScheduleForRange() and getAppointmentsForPatient() — same
// select shape and row transformation either way, they only differ in
// which WHERE clause and sort order scopes the rows. Extracted here rather
// than duplicated, since it's now used by two query functions doing
// structurally identical work.
const APPOINTMENT_SCHEDULE_SELECT = `id, scheduled_start, scheduled_end, status, priority, is_emergency, patient_id, doctor_id,
   chair_id, visit_type_id, chief_complaint, notes, branch_id,
   branches ( name ),
   patients ( full_name ),
   staff_profiles!appointments_doctor_id_fkey ( full_name ),
   chairs ( label ),
   visit_types ( name, color, price )`;

function mapScheduleRow(row: ScheduleQueryRow): ScheduleRow {
  return {
    id: row.id,
    scheduled_start: row.scheduled_start,
    scheduled_end: row.scheduled_end,
    status: row.status,
    priority: row.priority,
    is_emergency: row.is_emergency,
    patient_id: row.patient_id,
    patient_name: row.patients?.full_name ?? "—",
    doctor_id: row.doctor_id,
    doctor_name: row.staff_profiles?.full_name ?? "—",
    chair_id: row.chair_id,
    chair_label: row.chairs?.label ?? null,
    branch_id: row.branch_id,
    branch_name: row.branches?.name ?? null,
    visit_type_id: row.visit_type_id,
    visit_type_name: row.visit_types?.name ?? "—",
    visit_type_color: row.visit_types?.color ?? "#6366f1",
    visit_type_price: Number(row.visit_types?.price ?? 0),
    chief_complaint: row.chief_complaint,
    notes: row.notes,
  };
}

/** Schedule for [startIso, endIsoExclusive), oldest-first, with patient/doctor/chair/visit-type names already joined in. */
export async function getScheduleForRange(
  startIso: string,
  endIsoExclusive: string,
): Promise<ScheduleRow[]> {
  const [supabase, branchId] = await Promise.all([createClient(), currentBranchId()]);
  let query = supabase
    .from("appointments")
    .select(APPOINTMENT_SCHEDULE_SELECT)
    .gte("scheduled_start", startIso)
    .lt("scheduled_start", endIsoExclusive)
    .is("deleted_at", null);
  if (branchId) query = query.eq("branch_id", branchId);
  const { data, error } = await query.order("scheduled_start", { ascending: true });

  if (error) {
    console.error("getScheduleForRange failed", error);
    return [];
  }

  return ((data ?? []) as unknown as ScheduleQueryRow[]).map(mapScheduleRow);
}

/** Today's full schedule — a thin wrapper around `getScheduleForRange` for the Reception Dashboard. */
export async function getTodaysSchedule(): Promise<ScheduleRow[]> {
  return getScheduleForRange(startOfTodayIso(), startOfTomorrowIso());
}

/** Today's visits that are still on (not cancelled, not a no-show), counted without loading them. Null if the count fails. */
export async function countTodaysAppointments(): Promise<number | null> {
  const [supabase, branchId] = await Promise.all([createClient(), currentBranchId()]);
  let query = supabase
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .is("deleted_at", null)
    .not("status", "in", "(cancelled,no_show)")
    .gte("scheduled_start", startOfTodayIso())
    .lt("scheduled_start", startOfTomorrowIso());
  if (branchId) query = query.eq("branch_id", branchId);
  const { count, error } = await query;
  if (error) {
    console.error("countTodaysAppointments failed", error);
    return null;
  }
  return count;
}

/** One patient's full appointment history, most recent first — for Patient Profile's Appointments tab and Timeline. Same select/row-mapping as getScheduleForRange(), scoped by patient instead of a date range. */
export async function getAppointmentsForPatient(patientId: string): Promise<ScheduleRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(APPOINTMENT_SCHEDULE_SELECT)
    .eq("patient_id", patientId)
    .is("deleted_at", null)
    .order("scheduled_start", { ascending: false });

  if (error) {
    console.error("getAppointmentsForPatient failed", error);
    return [];
  }

  return ((data ?? []) as unknown as ScheduleQueryRow[]).map(mapScheduleRow);
}

export interface RecentActivityRow {
  id: string;
  appointment_id: string;
  from_status: AppointmentStatus | null;
  to_status: AppointmentStatus;
  created_at: string;
  patient_name: string;
}

/** Most recent appointment status changes across the clinic, for the dashboard's "Recent Activity" feed. */
export async function getRecentActivity(limit = 8): Promise<RecentActivityRow[]> {
  const [supabase, branchId] = await Promise.all([createClient(), currentBranchId()]);
  let query = supabase
    .from("appointment_status_history")
    .select("id, appointment_id, from_status, to_status, created_at, appointments!inner ( branch_id, patients ( full_name ) )");
  if (branchId) query = query.eq("appointments.branch_id", branchId);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(limit);

  if (error) {
    console.error("getRecentActivity failed", error);
    return [];
  }

  return (
    data as unknown as {
      id: string;
      appointment_id: string;
      from_status: AppointmentStatus | null;
      to_status: AppointmentStatus;
      created_at: string;
      appointments: { patients: { full_name: string } | null } | null;
    }[]
  ).map((row) => ({
    id: row.id,
    appointment_id: row.appointment_id,
    from_status: row.from_status,
    to_status: row.to_status,
    created_at: row.created_at,
    patient_name: row.appointments?.patients?.full_name ?? "—",
  }));
}

export interface BookingWindow {
  id: string;
  scheduled_start: string;
  scheduled_end: string;
}

const OVERLAP_CHECK_STATUSES: AppointmentStatus[] = [
  "scheduled",
  "confirmed",
  "checked_in",
  "waiting",
  "in_treatment",
  "completed",
];

/** Same-day bookings for a doctor, for the pre-insert conflict check in createAppointment/updateAppointment. */
export async function getDoctorBookingsForDay(doctorId: string, dayIso: string): Promise<BookingWindow[]> {
  const supabase = await createClient();
  const dayStart = new Date(dayIso);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);

  const { data } = await supabase
    .from("appointments")
    .select("id, scheduled_start, scheduled_end")
    .eq("doctor_id", doctorId)
    .in("status", OVERLAP_CHECK_STATUSES)
    .is("deleted_at", null)
    .gte("scheduled_start", dayStart.toISOString())
    .lt("scheduled_start", dayEnd.toISOString());

  return data ?? [];
}

/** Same-day bookings for a chair, for the pre-insert conflict check. */
export async function getChairBookingsForDay(chairId: string, dayIso: string): Promise<BookingWindow[]> {
  const supabase = await createClient();
  const dayStart = new Date(dayIso);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);

  const { data } = await supabase
    .from("appointments")
    .select("id, scheduled_start, scheduled_end")
    .eq("chair_id", chairId)
    .in("status", OVERLAP_CHECK_STATUSES)
    .is("deleted_at", null)
    .gte("scheduled_start", dayStart.toISOString())
    .lt("scheduled_start", dayEnd.toISOString());

  return data ?? [];
}

// ---------------------------------------------------------------------------
// Doctor Schedule Management (Phase 3B, Milestone 2).
// ---------------------------------------------------------------------------

/** A doctor's recurring weekly-hours blocks, ordered for display (day, then time). */
export async function listDoctorWeeklyHours(doctorId: string): Promise<DoctorWeeklyHours[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("doctor_weekly_hours")
    .select("*")
    .eq("doctor_id", doctorId)
    .order("day_of_week")
    .order("start_minutes");

  if (error) {
    console.error("listDoctorWeeklyHours failed", error);
    return [];
  }
  return data ?? [];
}

/** A doctor's vacation date ranges, most recent first. */
export async function listDoctorVacations(doctorId: string): Promise<DoctorVacation[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("doctor_vacations")
    .select("*")
    .eq("doctor_id", doctorId)
    .order("start_date", { ascending: false });

  if (error) {
    console.error("listDoctorVacations failed", error);
    return [];
  }
  return data ?? [];
}

/** A doctor's single-date hour overrides, most recent first. */
export async function listDoctorScheduleExceptions(doctorId: string): Promise<DoctorScheduleException[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("doctor_schedule_exceptions")
    .select("*")
    .eq("doctor_id", doctorId)
    .order("exception_date", { ascending: false });

  if (error) {
    console.error("listDoctorScheduleExceptions failed", error);
    return [];
  }
  return data ?? [];
}

/**
 * Fetches and maps a doctor's full schedule configuration into the pure
 * `DoctorScheduleInput` shape `computeAvailabilityWindows` (validation.ts)
 * expects — the one round trip the booking Server Actions need before
 * running the availability check.
 */
export async function getDoctorScheduleInput(doctorId: string, branchId?: string | null): Promise<DoctorScheduleInput> {
  const [weeklyHours, vacations, exceptions] = await Promise.all([
    listDoctorWeeklyHours(doctorId),
    listDoctorVacations(doctorId),
    listDoctorScheduleExceptions(doctorId),
  ]);

  return {
    // Hours set for another branch don't make the doctor available here;
    // hours with no branch apply everywhere.
    weeklyHours: weeklyHours.filter((row) => !branchId || !row.branch_id || row.branch_id === branchId).map((row) => ({
      dayOfWeek: row.day_of_week,
      startMinutes: row.start_minutes,
      endMinutes: row.end_minutes,
    })),
    vacations: vacations.map((row) => ({ startDate: row.start_date, endDate: row.end_date })),
    exceptions: exceptions.map((row) => ({
      date: row.exception_date,
      startMinutes: row.start_minutes,
      endMinutes: row.end_minutes,
    })),
  };
}
