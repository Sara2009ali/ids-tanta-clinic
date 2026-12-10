import type { Locale } from "@/lib/i18n/types";

/**
 * The Intl locale tag for a UI locale. Arabic uses Egyptian month and day
 * names with Latin digits (12 not ١٢), which is what Egyptian clinics
 * write on paper and type on their phones.
 */
export function intlLocale(locale: Locale): string {
  return locale === "ar" ? "ar-EG-u-nu-latn" : "en-US";
}

/** "Dec 6, 2026" / "6 ديسمبر 2026"; "—" for empty or invalid input. */
export function formatShortDate(value: string | null | undefined, locale: Locale): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(intlLocale(locale), { year: "numeric", month: "short", day: "numeric" });
}
