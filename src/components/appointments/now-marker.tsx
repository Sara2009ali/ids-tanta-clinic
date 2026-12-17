"use client";

import { useLocale, useTx } from "@/components/locale-provider";
import { useNow } from "@/components/motion/use-now";
import { intlLocale } from "@/lib/i18n/format";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";
import { cn } from "@/lib/utils";

/**
 * The current time as text, but only while it falls between `after` (the
 * start of the item above, if any) and `before` (the start of the item below,
 * if any). Put a marker between every pair of items: exactly one shows, and
 * it moves on its own as the day goes by. Null on the server and while hydrating.
 */
function useNowBetween(after?: string, before?: string): string | null {
  const now = useNow();
  const { locale } = useLocale();
  if (now === 0) return null;
  if (after && now < new Date(after).getTime()) return null;
  if (before && now >= new Date(before).getTime()) return null;
  return new Date(now).toLocaleTimeString(intlLocale(locale), { hour: "numeric", minute: "2-digit", timeZone: APP_TIMEZONE });
}

function Line({ time, className, compact }: { time: string; className?: string; compact?: boolean }) {
  const tx = useTx();
  return (
    <div role="separator" aria-label={`${tx("Now")} ${time}`} className={cn("flex items-center gap-2", className)}>
      <span className={cn("now-dot shrink-0 rounded-full bg-gold", compact ? "size-2" : "size-2.5")} />
      <span className="h-px flex-1 bg-gradient-to-r from-gold/80 via-gold/40 to-transparent rtl:bg-gradient-to-l" />
      {!compact && (
        <span className="shrink-0 rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-medium text-gold-text tabular-nums ring-1 ring-gold/30">
          {tx("Now")} · {time}
        </span>
      )}
    </div>
  );
}

/** The gold now-line as a free-standing element (e.g. inside a calendar day column). */
export function NowMarker({
  after,
  before,
  className,
  compact = false,
}: {
  after?: string;
  before?: string;
  className?: string;
  /** Dot and line only, for narrow columns. */
  compact?: boolean;
}) {
  const time = useNowBetween(after, before);
  if (!time) return null;
  return <Line time={time} className={className} compact={compact} />;
}

/** The now-line as a row of the schedule timeline (same grid as its rows). */
export function TimelineNowRow({ after, before }: { after?: string; before?: string }) {
  const time = useNowBetween(after, before);
  if (!time) return null;
  return (
    <li className="grid grid-cols-[3.75rem_1rem_1fr] gap-x-2.5 sm:grid-cols-[4.5rem_1rem_1fr]">
      <span />
      <Line time={time} className="col-span-2 my-1.5 ms-[3px]" />
    </li>
  );
}
