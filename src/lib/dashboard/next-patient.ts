import type { AppointmentStatus } from "@/types/domain";

/** Statuses of a visit that hasn't been seen yet (the patient may already be in the clinic). */
const UPCOMING: AppointmentStatus[] = ["scheduled", "confirmed", "checked_in", "waiting"];

export interface NextPatientInput {
  scheduled_start: string;
  scheduled_end: string;
  status: AppointmentStatus;
}

/**
 * The patient reception should look at next: the earliest visit today that
 * hasn't been seen and hasn't ended. A visit whose slot already passed but
 * is still waiting counts (late patient), as long as its end is in the future.
 */
export function pickNextPatient<T extends NextPatientInput>(rows: T[], now: Date = new Date()): T | null {
  const candidates = rows
    .filter((row) => UPCOMING.includes(row.status) && new Date(row.scheduled_end).getTime() > now.getTime())
    .sort((a, b) => new Date(a.scheduled_start).getTime() - new Date(b.scheduled_start).getTime());
  return candidates[0] ?? null;
}

/** Whole minutes from now to the start; 0 or less means "now". */
export function minutesUntil(iso: string, now: Date = new Date()): number {
  return Math.ceil((new Date(iso).getTime() - now.getTime()) / 60_000);
}

export type DayPart = "morning" | "afternoon" | "evening";

export function dayPart(hour: number): DayPart {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  return "evening";
}
