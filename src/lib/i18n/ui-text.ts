import type { Locale } from "@/lib/i18n/types";
import { AR_UI_TEXT } from "@/lib/i18n/ui-text-catalog";
import { AR_SERVER_MESSAGES } from "@/lib/i18n/server-messages-catalog";

/**
 * Translates a piece of on-screen English text into the viewer's language.
 *
 * Screens written before the dictionary existed use their English text as
 * the key: tx("Balance Due"). The Arabic lives in ui-text-catalog.ts, and
 * ui-text-catalog.test.ts fails when any tx("...") in the code has no
 * Arabic entry, so English mode is all English and Arabic mode is all
 * Arabic. Newer screens use the keyed dictionary (en.ts/ar.ts); both end
 * up in the same place.
 */
export type Tx = ((text: string, vars?: Record<string, string | number>) => string) & {
  /** The viewer's locale, for formatting dates and numbers the same way. */
  locale: Locale;
};

function fill(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

export function translateUiText(locale: Locale, text: string): string {
  if (locale !== "ar") return text;
  return AR_UI_TEXT[text] ?? AR_SERVER_MESSAGES[text] ?? text;
}

export function makeTx(locale: Locale): Tx {
  return Object.assign((text: string, vars?: Record<string, string | number>) => fill(translateUiText(locale, text), vars), {
    locale,
  });
}

/**
 * Marks English text that is defined outside a component (a constant list
 * of labels, a helper that returns a label) and translated later with
 * tx(value) where it is shown. Returns the text unchanged; it exists so the
 * catalog test can find these strings.
 */
export function msg<T extends string>(text: T): T {
  return text;
}
