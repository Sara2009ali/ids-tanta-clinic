import "server-only";

import { cookies } from "next/headers";
import { en } from "@/lib/i18n/en";
import { ar } from "@/lib/i18n/ar";
import { DEFAULT_LOCALE, LOCALE_COOKIE_NAME, isLocale } from "@/lib/i18n/cookie";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import { makeTx, type Tx } from "@/lib/i18n/ui-text";

const DICTIONARIES: Record<Locale, Dictionary> = { en, ar };

/** Reads the persisted locale cookie for the current request; falls back to DEFAULT_LOCALE when absent/invalid. */
export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE_NAME)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}

/** Server-component version of useTx(): tx("English text") in the viewer's language. */
export async function getTx(): Promise<Tx> {
  return makeTx(await getLocale());
}
