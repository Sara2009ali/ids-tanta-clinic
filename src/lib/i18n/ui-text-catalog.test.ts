import { describe, expect, it } from "vitest";
import { AR_UI_TEXT } from "@/lib/i18n/ui-text-catalog";
import { AR_SERVER_MESSAGES } from "@/lib/i18n/server-messages-catalog";
import { makeTx } from "@/lib/i18n/ui-text";
import { listUiText } from "../../../scripts/list-ui-text.mjs";

describe("Arabic UI text", () => {
  it("has Arabic for every tx()/msg() string on screen, so Arabic mode is fully Arabic", () => {
    const texts = [...(listUiText("src") as Map<string, string>).entries()];
    expect(texts.length).toBeGreaterThan(500);
    const missing = texts
      .filter(([text]) => !(text in AR_UI_TEXT) && !(text in AR_SERVER_MESSAGES))
      .map(([text, file]) => `${file}: ${text}`);
    expect(missing).toEqual([]);
  });

  it("keeps every {placeholder} in the Arabic", () => {
    for (const [english, arabic] of Object.entries(AR_UI_TEXT)) {
      for (const placeholder of english.match(/\{\w+\}/g) ?? []) {
        expect(arabic, english).toContain(placeholder);
      }
    }
  });

  it("has no Latin words left in the Arabic (except brand and code names)", () => {
    const allowed = /\b(Dentra|Denny|Excel|CSV|PDF|WhatsApp|SMS|ID|FDI|hex|EGP|PO|INV|URL|Paymob)\b/g;
    for (const [english, arabic] of Object.entries(AR_UI_TEXT)) {
      const rest = arabic.replace(/\{\w+\}/g, "").replace(allowed, "").replace(/#[0-9a-f]{3,6}/gi, "");
      expect(/[A-Za-z]{2,}/.test(rest), `${english} -> ${arabic}`).toBe(false);
    }
  });

  it("English mode returns the English text, Arabic mode the Arabic, with placeholders filled", () => {
    expect(makeTx("en")("Edit {label}", { label: "Chair 1" })).toBe("Edit Chair 1");
    const ar = makeTx("ar")("Edit {label}", { label: "Chair 1" });
    expect(ar).toContain("Chair 1");
    expect(ar).not.toContain("Edit");
  });
});
