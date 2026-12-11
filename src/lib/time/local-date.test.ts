import { describe, expect, it } from "vitest";
import { localIsoDate } from "@/lib/time/local-date";

describe("localIsoDate", () => {
  it("returns the Cairo day just after midnight, where toISOString() still gives yesterday", () => {
    const justAfterMidnight = new Date("2026-12-10T22:30:00.000Z"); // 00:30 on Dec 11 in Cairo
    expect(justAfterMidnight.toISOString().slice(0, 10)).toBe("2026-12-10");
    expect(localIsoDate(justAfterMidnight)).toBe("2026-12-11");
  });
});
