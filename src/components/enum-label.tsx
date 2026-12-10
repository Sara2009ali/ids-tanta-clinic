"use client";

import { useLocale } from "@/components/locale-provider";
import { enumLabel, enumLabels, type EnumKind, type EnumLabels } from "@/lib/i18n/enum-labels";

/**
 * Renders a database enum value in the viewer's language. A client
 * component on purpose: it can be dropped into server-rendered and
 * client-rendered trees alike (badges, tables, timelines) without the
 * parent needing to know or pass the locale.
 */
export function EnumLabel({ kind, value }: { kind: EnumKind; value: string }) {
  const { locale } = useLocale();
  return <>{enumLabel(locale, kind, value)}</>;
}

/** All enum label maps for the current locale — for client code that needs strings (select options, filters). */
export function useEnumLabels(): EnumLabels {
  return enumLabels(useLocale().locale);
}
