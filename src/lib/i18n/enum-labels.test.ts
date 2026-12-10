import { describe, expect, it } from "vitest";
import { enumLabel, enumLabels, type EnumKind } from "./enum-labels";

describe("enum labels", () => {
  const en = enumLabels("en");
  const ar = enumLabels("ar");

  it("has an Arabic label for every English enum value, and nothing extra", () => {
    for (const kind of Object.keys(en) as EnumKind[]) {
      expect(Object.keys(ar[kind]).sort(), kind).toEqual(Object.keys(en[kind]).sort());
    }
  });

  it("Arabic labels are non-empty and actually Arabic", () => {
    for (const kind of Object.keys(ar) as EnumKind[]) {
      for (const [value, label] of Object.entries(ar[kind])) {
        expect(label.trim(), `${kind}.${value}`).not.toBe("");
        expect(/[؀-ۿ]/.test(label), `${kind}.${value} = ${label}`).toBe(true);
      }
    }
  });

  it("looks up one value, falling back to the raw value when unknown", () => {
    expect(enumLabel("en", "appointmentStatus", "no_show")).toBe("No Show");
    expect(enumLabel("ar", "appointmentStatus", "no_show")).toBe("لم يحضر");
    expect(enumLabel("ar", "appointmentStatus", "some_future_status")).toBe("some_future_status");
  });
});
