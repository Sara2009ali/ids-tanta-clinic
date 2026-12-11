import { describe, expect, it } from "vitest";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";
import { appointmentFormSchema } from "@/lib/appointments/schema";
import { isWithinWorkingHours } from "@/lib/appointments/validation";

function scheduledStartFor(date: string, time: string): string {
  const parsed = appointmentFormSchema.parse({
    patient_id: "p",
    doctor_id: "d",
    visit_type_id: "v",
    scheduled_date: date,
    scheduled_time: time,
    duration_minutes: 30,
  });
  return parsed.scheduled_start;
}

describe("server timezone (regression: bookings stored two hours off)", () => {
  it("tests run in the same timezone production is pinned to", () => {
    expect(process.env.TZ).toBe(APP_TIMEZONE);
  });

  it("a 10:00 booking in winter is stored as 08:00 UTC (Cairo is UTC+2)", () => {
    expect(scheduledStartFor("2026-12-11", "10:00")).toBe("2026-12-11T08:00:00.000Z");
  });

  it("a 10:00 booking in summer is stored as 07:00 UTC (Egypt daylight saving, UTC+3)", () => {
    expect(scheduledStartFor("2026-07-15", "10:00")).toBe("2026-07-15T07:00:00.000Z");
  });

  it("working hours are checked in Cairo time, not UTC", () => {
    const start = scheduledStartFor("2026-12-11", "10:00");
    const end = scheduledStartFor("2026-12-11", "10:30");
    expect(isWithinWorkingHours(start, end, { startMinutes: 9 * 60, endMinutes: 21 * 60 })).toBe(true);
    const late = scheduledStartFor("2026-12-11", "22:00");
    const lateEnd = scheduledStartFor("2026-12-11", "22:30");
    expect(isWithinWorkingHours(late, lateEnd, { startMinutes: 9 * 60, endMinutes: 21 * 60 })).toBe(false);
  });
});
