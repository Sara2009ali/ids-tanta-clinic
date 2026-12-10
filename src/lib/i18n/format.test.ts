import { describe, expect, it } from "vitest";
import { formatShortDate, intlLocale } from "@/lib/i18n/format";

describe("formatShortDate", () => {
  it("uses Arabic month names with Latin digits for Arabic", () => {
    const text = formatShortDate("2026-12-06T12:00:00Z", "ar");
    expect(text).toMatch(/ديسمبر/);
    expect(text).toMatch(/2026/);
    expect(text).not.toMatch(/[٠-٩]/);
  });

  it("keeps the English format for English", () => {
    expect(formatShortDate("2026-12-06T12:00:00Z", "en")).toBe("Dec 6, 2026");
  });

  it("returns a dash for empty or invalid values", () => {
    expect(formatShortDate(null, "ar")).toBe("—");
    expect(formatShortDate("not a date", "en")).toBe("—");
  });

  it("maps locales to Intl tags", () => {
    expect(intlLocale("en")).toBe("en-US");
    expect(intlLocale("ar")).toBe("ar-EG-u-nu-latn");
  });
});
