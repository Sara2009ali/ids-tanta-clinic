import { describe, expect, it } from "vitest";
import { makeTx } from "@/lib/i18n/ui-text";
import { formatAuditChanges } from "./format-changes";

describe("formatAuditChanges", () => {
  const change = {
    doctor_id: "8b1f0c1e-0000-4000-8000-000000000000",
    visit_type_id: null,
    type: "percentage",
    config: { rate: 30 },
  };

  it("hides ids and nulls, and labels fields in English", () => {
    expect(formatAuditChanges(change, makeTx("en"))).toBe("Type: Percentage of invoice, Rate: 30");
  });

  it("is fully Arabic in Arabic mode", () => {
    const line = formatAuditChanges(change, makeTx("ar"));
    expect(line).not.toMatch(/[A-Za-z]/);
    expect(line).toContain("30");
  });

  it("falls back to a dash when there is nothing readable", () => {
    expect(formatAuditChanges({ invoice_id: "x" }, makeTx("en"))).toBe("—");
    expect(formatAuditChanges(null, makeTx("ar"))).toBe("—");
  });
});
