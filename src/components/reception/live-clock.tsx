"use client";

import { useLocale } from "@/components/locale-provider";
import { useNow } from "@/components/motion/use-now";
import { intlLocale } from "@/lib/i18n/format";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";

/** The clinic's current time (Cairo), refreshed with the shared 30-second clock. */
export function LiveClock({ className }: { className?: string }) {
  const now = useNow();
  const { locale } = useLocale();
  if (now === 0) return <span className={className}>&nbsp;</span>;
  return (
    <time className={className} dateTime={new Date(now).toISOString()}>
      {new Date(now).toLocaleTimeString(intlLocale(locale), { hour: "numeric", minute: "2-digit", timeZone: APP_TIMEZONE })}
    </time>
  );
}
