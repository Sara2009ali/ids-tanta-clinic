import { describe, expect, it } from "vitest";
import { dayPart, minutesUntil, pickNextPatient } from "@/lib/dashboard/next-patient";

const NOW = new Date("2026-12-17T10:00:00Z");
const row = (id: string, start: string, end: string, status: "scheduled" | "waiting" | "completed" | "in_treatment" | "cancelled") => ({
  id,
  scheduled_start: `2026-12-17T${start}:00Z`,
  scheduled_end: `2026-12-17T${end}:00Z`,
  status,
});

describe("next patient", () => {
  it("picks the earliest unseen visit that hasn't ended", () => {
    const rows = [
      row("done", "08:00", "08:30", "completed"),
      row("later", "11:00", "11:30", "scheduled"),
      row("late", "09:45", "10:15", "waiting"),
      row("chair", "09:30", "10:30", "in_treatment"),
      row("off", "10:10", "10:40", "cancelled"),
    ];
    expect(pickNextPatient(rows, NOW)?.id).toBe("late");
  });

  it("skips visits whose time is over and returns null when none are left", () => {
    expect(pickNextPatient([row("missed", "08:00", "08:30", "scheduled")], NOW)).toBeNull();
    expect(pickNextPatient([], NOW)).toBeNull();
  });

  it("counts minutes until the start", () => {
    expect(minutesUntil("2026-12-17T10:10:00Z", NOW)).toBe(10);
    expect(minutesUntil("2026-12-17T09:50:00Z", NOW)).toBe(-10);
  });

  it("names the part of the day", () => {
    expect([dayPart(6), dayPart(13), dayPart(19), dayPart(2)]).toEqual(["morning", "afternoon", "evening", "evening"]);
  });
});
