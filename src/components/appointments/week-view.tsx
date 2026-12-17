import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { addDays, dateKey, groupByDateKey } from "@/lib/appointments/calendar-dates";
import type { ScheduleRow } from "@/lib/appointments/queries";
import { NowMarker } from "@/components/appointments/now-marker";
import { KhatamStar } from "@/components/brand/ornament";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";
import { makeTx } from "@/lib/i18n/ui-text";

function formatTime(iso: string, locale: Locale) {
  return new Date(iso).toLocaleTimeString(intlLocale(locale), { hour: "2-digit", minute: "2-digit" });
}

const STRUCK = new Set(["cancelled", "no_show"]);

/**
 * `start` must be the Sunday returned by `getViewRange("week", anchor).start`.
 *
 * `locale`/`emptyDayLabel`/`dayAnnotations`/`dimmedDateKeys` are all
 * optional and additive — the plain /appointments week view omits them.
 * Doctor Schedule's week view supplies them, to annotate each day with that
 * doctor's working hours without this component knowing about availability.
 *
 * Each visit is a small "ticket" edged in its visit-type colour that opens
 * the patient. Today's column is crowned in gold and carries the live
 * now-line between its visits.
 */
export function WeekView({
  uiLocale,
  rows,
  start,
  locale,
  emptyDayLabel,
  dayAnnotations,
  dimmedDateKeys,
}: {
  rows: ScheduleRow[];
  start: Date;
  locale?: string;
  emptyDayLabel?: string;
  /** Rendered under the day header, keyed by the same YYYY-MM-DD `dateKey()` used elsewhere in this module. */
  dayAnnotations?: Map<string, ReactNode>;
  /** Days that get a dimmed, non-working-day treatment instead of the plain border. */
  dimmedDateKeys?: Set<string>;
  /** The viewer's language, for times. */
  uiLocale: Locale;
}) {
  const tx = makeTx(uiLocale);
  const emptyLabel = emptyDayLabel ?? tx("No appointments");
  const grouped = groupByDateKey(rows);
  const today = dateKey(new Date().toISOString());
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const formatLocale = locale ?? intlLocale(uiLocale);
  const weekdayFormatter = new Intl.DateTimeFormat(formatLocale, { weekday: "short" });
  const dayFormatter = new Intl.DateTimeFormat(formatLocale, { day: "numeric" });

  return (
    <div className="overflow-x-auto pb-1">
      <div className="grid min-w-[880px] grid-cols-7 gap-2.5">
        {days.map((day, dayIndex) => {
          const key = dateKey(day.toISOString());
          const dayRows = (grouped.get(key) ?? []).slice().sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start));
          const isToday = key === today;
          const isPast = key < today;
          const isDimmed = dimmedDateKeys?.has(key) ?? false;

          return (
            <div
              key={key}
              className={cn(
                "royal-rise relative flex min-h-80 flex-col gap-2.5 overflow-hidden rounded-2xl p-2.5",
                isToday
                  ? "bg-primary/[0.045] shadow-elevation-featured ring-1 ring-gold/40"
                  : "bg-card/70 ring-1 ring-border/80",
                isDimmed && !isToday && "bg-muted/40",
              )}
              style={{ animationDelay: `${dayIndex * 40}ms` }}
            >
              {isToday && (
                <span aria-hidden="true" className="absolute inset-x-6 top-0 h-[3px] rounded-b-full bg-gradient-to-r from-transparent via-gold to-transparent" />
              )}
              <div className="flex items-end justify-between px-1 pt-1">
                <div>
                  <p className={cn("text-xs font-medium", isToday ? "text-gold-text" : "text-muted-foreground")}>
                    {weekdayFormatter.format(day)}
                  </p>
                  <p
                    className={cn(
                      "font-heading text-2xl leading-tight font-medium tabular-nums",
                      isPast && "text-muted-foreground",
                      isToday && "text-primary",
                    )}
                  >
                    {dayFormatter.format(day)}
                  </p>
                </div>
                {isToday ? (
                  <KhatamStar className="mb-1.5 size-4 text-gold" filled />
                ) : (
                  dayRows.length > 0 && (
                    <span className="mb-1 rounded-full bg-muted px-1.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                      {dayRows.length}
                    </span>
                  )
                )}
              </div>
              {dayAnnotations?.get(key) && (
                <p className="px-1 text-[11px] text-muted-foreground/80">{dayAnnotations.get(key)}</p>
              )}
              <div className="flex flex-1 flex-col gap-1.5">
                {dayRows.length === 0 && (
                  <p className="m-auto flex flex-col items-center gap-1.5 text-xs text-muted-foreground/60">
                    <KhatamStar className="size-3.5 text-gold/50" />
                    {emptyLabel}
                  </p>
                )}
                {dayRows.map((row, index) => {
                  const struck = STRUCK.has(row.status);
                  return (
                    <Fragment key={row.id}>
                      {isToday && (
                        <NowMarker compact after={index === 0 ? undefined : dayRows[index - 1].scheduled_start} before={row.scheduled_start} />
                      )}
                      <Link
                        href={`/patients/${row.patient_id}`}
                        className={cn(
                          "group/ticket block rounded-lg border-s-[3px] bg-card px-2 py-1.5 text-xs shadow-elevation-low ring-1 ring-foreground/[0.07] transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-elevation-high",
                          struck && "opacity-55",
                          row.status === "in_treatment" && "ring-primary/40",
                        )}
                        style={{ borderInlineStartColor: row.visit_type_color }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-medium text-muted-foreground tabular-nums">{formatTime(row.scheduled_start, uiLocale)}</span>
                          {row.status === "completed" && <Check className="size-3 text-success" strokeWidth={3} aria-hidden />}
                          {row.status === "in_treatment" && (
                            <span className="relative flex size-1.5" aria-hidden>
                              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                              <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
                            </span>
                          )}
                          {(row.status === "checked_in" || row.status === "waiting") && (
                            <span className="size-1.5 rounded-full bg-gold" aria-hidden />
                          )}
                        </div>
                        <p className={cn("truncate font-medium text-foreground", struck && "line-through decoration-muted-foreground/60")}>
                          {row.patient_name}
                        </p>
                      </Link>
                    </Fragment>
                  );
                })}
                {isToday && dayRows.length > 0 && <NowMarker compact after={dayRows[dayRows.length - 1].scheduled_start} />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
