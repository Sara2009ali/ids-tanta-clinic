"use client";

import { useTx } from "@/components/locale-provider";
import type { CLINIC_TIMEZONE_OPTIONS } from "@/lib/onboarding/schema";

/** City names for the timezone pickers, in the interface language. */
export function useTimezoneLabels(): Record<(typeof CLINIC_TIMEZONE_OPTIONS)[number], string> {
  const tx = useTx();
  return {
    "Africa/Cairo": tx("Cairo"),
    "Asia/Riyadh": tx("Riyadh"),
    "Asia/Dubai": tx("Dubai"),
    "Asia/Kuwait": tx("Kuwait"),
    "Europe/Istanbul": tx("Istanbul"),
    "Europe/London": tx("London"),
  };
}
