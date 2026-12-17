import Link from "next/link";
import { cn } from "@/lib/utils";
import { addDays, dateKey, groupByDateKey } from "@/lib/appointments/calendar-dates";
import type { ScheduleRow } from "@/lib/appointments/queries";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";
import { makeTx } from "@/lib/i18n/ui-text";

const MAX_VISIBLE_PER_DAY = 3;

function formatTime(iso: string, locale: Locale) {
  return new Date(iso).toLocaleTimeString(intlLocale(locale), { hour: "2-digit", minute: "2-digit" });
}

/** A calm emerald wash that deepens with how busy the day is. */
function busyWash(count: number): string | undefined {
  if (count === 0) return undefined;
  const alpha = count >= 8 ? 0.13 : count >= 5 ? 0.09 : count >= 3 ? 0.06 : 0.035;
  return `oklch(0.55 0.1 165 / ${alpha})`;
}

/** `start` must be the grid-start Sunday returned by `getViewRange("month", anchor).start`. */
export function MonthView({
  uiLocale,
  rows,
  start,
  anchor,
  weekdayLabels,
}: {
  rows: ScheduleRow[];
  start: Date;
  anchor: Date;
  /** Sun..Sat, defaults to English — pass the translated labels from the (localized) caller page. */
  weekdayLabels: string[];
  /** The viewer's language, for times. */
  uiLocale: Locale;
}) {
  const tx = makeTx(uiLocale);
  const grouped = groupByDateKey(rows);
  const today = dateKey(new Date().toISOString());
  const currentMonth = anchor.getMonth();
  const days = Array.from({ length: 42 }, (_, index) => addDays(start, index));
  const dayNumber = new Intl.NumberFormat(intlLocale(uiLocale));

  return (
    <div className="overflow-x-auto pb-1">
      <div className="royal-rise grid min-w-[880px] grid-cols-7 gap-px overflow-hidden rounded-2xl bg-border/70 shadow-elevation-low ring-1 ring-border">
        {weekdayLabels.map((label) => (
          <div key={label} className="bg-card px-2 py-2.5 text-center text-xs font-medium tracking-wide text-gold-text">
            {label}
          </div>
        ))}
        {days.map((day) => {
          const key = dateKey(day.toISOString());
          const dayRows = (grouped.get(key) ?? []).slice().sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start));
          const isCurrentMonth = day.getMonth() === currentMonth;
          const isToday = key === today;
          const visible = dayRows.slice(0, MAX_VISIBLE_PER_DAY);
          const overflow = dayRows.length - visible.length;

          return (
            <div
              key={key}
              className={cn("relative min-h-28 bg-card p-1.5", !isCurrentMonth && "bg-card/60 text-muted-foreground/70")}
            >
              {isCurrentMonth && busyWash(dayRows.length) && (
                <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundColor: busyWash(dayRows.length) }} />
              )}
              <div className="relative flex items-center justify-between">
                <span
                  className={cn(
                    "inline-flex size-7 items-center justify-center rounded-full font-heading text-sm tabular-nums",
                    isToday && "bg-primary font-semibold text-primary-foreground ring-2 ring-gold ring-offset-2 ring-offset-card",
                  )}
                >
                  {dayNumber.format(day.getDate())}
                </span>
                {dayRows.length > 0 && !isToday && (
                  <span className="text-[10px] font-medium text-muted-foreground tabular-nums">{dayRows.length}</span>
                )}
              </div>
              <div className="relative mt-1 flex flex-col gap-0.5">
                {visible.map((row) => (
                  <Link
                    key={row.id}
                    href={`/patients/${row.patient_id}`}
                    className={cn(
                      "flex items-center gap-1 truncate rounded-md border-s-2 bg-card/80 px-1 py-0.5 text-[11px] transition-colors hover:bg-card",
                      (row.status === "cancelled" || row.status === "no_show") && "line-through opacity-55",
                    )}
                    style={{ borderInlineStartColor: row.visit_type_color }}
                  >
                    <span className="shrink-0 text-muted-foreground tabular-nums">{formatTime(row.scheduled_start, uiLocale)}</span>
                    <span className="truncate">{row.patient_name}</span>
                  </Link>
                ))}
                {overflow > 0 && <p className="px-1 text-[11px] font-medium text-gold-text">{tx("+{count} more", { count: overflow })}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
