import { describe, expect, it } from "vitest";
import { defaultAppointmentSlot, toLocalDateTimeInputs } from "@/lib/appointments/default-slot";

const at = (y: number, mo: number, d: number, h: number, mi: number) => new Date(y, mo - 1, d, h, mi);

describe("defaultAppointmentSlot", () => {
  it("rounds up to the next 30-minute mark during the day", () => {
    expect(defaultAppointmentSlot(at(2026, 12, 10, 14, 10))).toEqual({ date: "2026-12-10", time: "14:30" });
    expect(defaultAppointmentSlot(at(2026, 12, 10, 14, 30))).toEqual({ date: "2026-12-10", time: "14:30" });
    expect(defaultAppointmentSlot(at(2026, 12, 10, 14, 45))).toEqual({ date: "2026-12-10", time: "15:00" });
  });

  it("never suggests midnight: late at night it moves to 09:00 tomorrow", () => {
    expect(defaultAppointmentSlot(at(2026, 12, 10, 23, 50))).toEqual({ date: "2026-12-11", time: "09:00" });
    expect(defaultAppointmentSlot(at(2026, 12, 10, 21, 0))).toEqual({ date: "2026-12-11", time: "09:00" });
    expect(defaultAppointmentSlot(at(2026, 12, 31, 22, 0))).toEqual({ date: "2027-01-01", time: "09:00" });
  });

  it("early in the morning it moves to 09:00 the same day", () => {
    expect(defaultAppointmentSlot(at(2026, 12, 11, 0, 5))).toEqual({ date: "2026-12-11", time: "09:00" });
    expect(defaultAppointmentSlot(at(2026, 12, 11, 8, 40))).toEqual({ date: "2026-12-11", time: "09:00" });
  });

  it("keeps the last daytime slot", () => {
    expect(defaultAppointmentSlot(at(2026, 12, 10, 20, 20))).toEqual({ date: "2026-12-10", time: "20:30" });
  });
});

describe("toLocalDateTimeInputs", () => {
  it("uses the local date just after midnight, not the UTC date", () => {
    expect(toLocalDateTimeInputs(at(2026, 12, 11, 0, 30))).toEqual({ date: "2026-12-11", time: "00:30" });
  });
});
