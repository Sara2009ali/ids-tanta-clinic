import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GUIDES, guidesFor, supportWhatsAppNumber, todayLine } from "@/lib/assistant/guides";
import { makeTx } from "@/lib/i18n/ui-text";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { en } from "@/lib/i18n/en";
import { ar } from "@/lib/i18n/ar";

function sources(dir: string): string {
  return readdirSync(dir, { withFileTypes: true })
    .map((e) => (e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith(".tsx") ? readFileSync(join(dir, e.name), "utf8") : ""))
    .join("\n");
}

describe("Denny's guides", () => {
  const steps = GUIDES.flatMap((g) => g.steps);

  it("only link to pages that exist", () => {
    for (const { href } of steps) if (href) expect(existsSync(`src/app/(app)${href}/page.tsx`), href).toBe(true);
  });

  it("only point at controls that are marked in the app", () => {
    const code = sources("src/app") + sources("src/components");
    for (const { target } of steps) if (target) expect(code, target).toContain(`data-denny="${target}"`);
  });

  it("quote button names exactly as they appear on screen, in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      const tx = makeTx(locale);
      const onScreen = new Set<string>();
      JSON.stringify(locale === "ar" ? ar : en, (_k, v) => (typeof v === "string" && onScreen.add(v), v));
      for (const label of ["New Invoice", "Add item", "Create invoice", "Issue", "Record Payment", "Add Doctor", "Add doctor", "Enable access", "From", "To"]) {
        onScreen.add(tx(label));
      }
      for (const { text } of steps) {
        for (const [, quoted] of tx(text).matchAll(/[“«]([^”»]+)[”»]/g)) expect([...onScreen], text).toContain(quoted);
      }
    }
  });

  it("are limited to what the role can do", () => {
    expect(guidesFor([])).toEqual([]);
    const reception = guidesFor([PERMISSIONS.PATIENTS_VIEW, PERMISSIONS.PATIENTS_CREATE]).map((g) => g.id);
    expect(reception).toEqual(["add-patient"]);
    expect(guidesFor(Object.values(PERMISSIONS))).toHaveLength(GUIDES.length);
  });
});

describe("supportWhatsAppNumber", () => {
  it("accepts a full international number and hides anything else", () => {
    expect(supportWhatsAppNumber("+20 100 000 0000")).toBe("201000000000");
    expect(supportWhatsAppNumber("00201000000000")).toBe("201000000000");
    expect(supportWhatsAppNumber("01000000000")).toBeNull();
    expect(supportWhatsAppNumber("")).toBeNull();
    expect(supportWhatsAppNumber(undefined)).toBeNull();
  });
});

describe("todayLine", () => {
  it("uses the right Arabic form for each count", () => {
    const line = (n: number) => makeTx("ar")(todayLine(n), { count: n });
    expect(line(1)).toContain("ميعاد واحد");
    expect(line(2)).toContain("ميعادين");
    expect(line(4)).toContain("4 مواعيد");
    expect(line(12)).toContain("12 ميعاد");
    expect(line(103)).toContain("103 مواعيد");
  });
});
