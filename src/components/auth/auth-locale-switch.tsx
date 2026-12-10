"use client";

import { Languages } from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";

/**
 * One-tap language switch for the signed-out screens, where Settings →
 * Preferences isn't reachable yet. Shows the *other* language's name in
 * that language ("English" / "العربية") so it's readable to someone who
 * can't read the current one.
 */
export function AuthLocaleSwitch() {
  const { locale, setLocale, dict } = useLocale();
  const next = locale === "ar" ? "en" : "ar";
  const label = next === "ar" ? dict.locale.arabic : dict.locale.english;

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() => setLocale(next)}
      lang={next}
      aria-label={`${dict.locale.label}: ${label}`}
    >
      <Languages className="size-4" />
      {label}
    </Button>
  );
}
