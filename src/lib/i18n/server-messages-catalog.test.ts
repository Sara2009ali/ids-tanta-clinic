import { describe, expect, it } from "vitest";
import { AR_SERVER_MESSAGES, translateServerMessage } from "@/lib/i18n/server-messages-catalog";
import { listServerMessages } from "../../../scripts/list-server-messages.mjs";

describe("Arabic server messages", () => {
  it("has an Arabic entry for every message server actions and schemas can return", () => {
    const messages = [...(listServerMessages("src") as Map<string, string>).entries()];
    expect(messages.length).toBeGreaterThan(200);
    const missing = messages.filter(([message]) => !(message in AR_SERVER_MESSAGES)).map(([m, f]) => `${f}: ${m}`);
    expect(missing).toEqual([]);
  });

  it("keeps {placeholders} in the Arabic text", () => {
    for (const [english, arabic] of Object.entries(AR_SERVER_MESSAGES)) {
      for (const placeholder of english.match(/\{\w+\}/g) ?? []) {
        expect(arabic, english).toContain(placeholder);
      }
    }
  });

  it("returns English unchanged and falls back to English for unknown text", () => {
    expect(translateServerMessage("en", "Select a date")).toBe("Select a date");
    expect(translateServerMessage("ar", "Select a date")).toBe("اختر التاريخ");
    expect(translateServerMessage("ar", "not in the catalog")).toBe("not in the catalog");
  });
});
