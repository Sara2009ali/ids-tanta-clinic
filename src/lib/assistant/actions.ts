"use server";

import { getCurrentPermissions } from "@/lib/authz/session";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import { countTodaysAppointments } from "@/lib/appointments/queries";

/** How many visits are on today's schedule, for Denny's daily line. Null when this person can't see appointments. */
export async function getTodayAppointmentCount(): Promise<number | null> {
  if (!hasPermission(await getCurrentPermissions(), PERMISSIONS.APPOINTMENTS_VIEW)) return null;
  return countTodaysAppointments();
}
