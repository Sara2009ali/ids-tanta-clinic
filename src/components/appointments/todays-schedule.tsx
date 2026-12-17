import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { type AppointmentStatus } from "@/types/domain";
import type { ScheduleRow } from "@/lib/appointments/queries";
import { EmptyState } from "@/components/ui/empty-state";
import { TimelineNowRow } from "@/components/appointments/now-marker";
import { cardHoverLift } from "@/lib/interactive-styles";
import { cn } from "@/lib/utils";
import { EnumLabel } from "@/components/enum-label";
import { intlLocale } from "@/lib/i18n/format";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";
import type { Locale } from "@/lib/i18n/types";

/** Exported so other appointment-status displays (e.g. PatientTimeline) use the exact same colors instead of re-declaring this map. */
export const STATUS_BADGE_VARIANT: Record<
  AppointmentStatus,
  "default" | "secondary" | "outline" | "destructive" | "success"
> = {
  scheduled: "outline",
  confirmed: "secondary",
  checked_in: "secondary",
  waiting: "default",
  in_treatment: "default",
  completed: "success",
  cancelled: "destructive",
  no_show: "destructive",
};

const CLOSED = new Set<AppointmentStatus>(["completed", "cancelled", "no_show"]);

function formatTime(iso: string, locale: Locale) {
  return new Date(iso).toLocaleTimeString(intlLocale(locale), { hour: "numeric", minute: "2-digit", timeZone: APP_TIMEZONE });
}

function dayKey(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: APP_TIMEZONE });
}

/** The status as a node on the timeline rail. */
function StatusNode({ status }: { status: AppointmentStatus }) {
  switch (status) {
    case "in_treatment":
      return (
        <span className="relative flex size-3">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-50" />
          <span className="relative inline-flex size-3 rounded-full bg-primary ring-4 ring-primary/15" />
        </span>
      );
    case "checked_in":
    case "waiting":
      return <span className="size-3 rounded-full bg-gold ring-4 ring-gold/20" />;
    case "completed":
      return (
        <span className="flex size-4 items-center justify-center rounded-full bg-success text-white">
          <Check className="size-2.5" strokeWidth={3} />
        </span>
      );
    case "cancelled":
    case "no_show":
      return (
        <span className="flex size-4 items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-border">
          <X className="size-2.5" strokeWidth={3} />
        </span>
      );
    case "confirmed":
      return <span className="size-3 rounded-full border-2 border-primary bg-primary/20" />;
    default:
      return <span className="size-3 rounded-full border-2 border-primary/45 bg-background" />;
  }
}

/**
 * A day's visits as a timeline: times on one side, a rail with each visit's
 * status as a node, and the visit card. With `nowMarker` (lists of today's
 * visits in time order), a gold "now" line sits between the right rows and
 * moves by itself. When the rows span several days, each row also shows
 * its date.
 */
export function TodaysSchedule({
  uiLocale,
  rows,
  emptyMessage = "No appointments scheduled for today.",
  doctorPrefix = "Dr.",
  emergencyLabel = "Emergency",
  urgentLabel = "Urgent",
  highPriorityLabel = "High priority",
  renderActions,
  nowMarker = false,
}: {
  rows: ScheduleRow[];
  emptyMessage?: string;
  /** All four default to English — pass the translated labels from a localized caller (Reception Workspace, Appointments day view). */
  doctorPrefix?: string;
  emergencyLabel?: string;
  urgentLabel?: string;
  highPriorityLabel?: string;
  /** Optional per-row actions slot (Reception Workspace, Appointments day view). Omitted everywhere else — same look as before. The whole row is a link to the patient's profile when this is absent; when present, only the patient's name links there instead, since a Link can't safely wrap the interactive buttons this slot renders. */
  renderActions?: (row: ScheduleRow) => ReactNode;
  /** The viewer's language, for times. */
  uiLocale: Locale;
  /** Show the live "now" line. Only for today's rows sorted by start time. */
  nowMarker?: boolean;
}) {
  // Only worth naming the branch when the list mixes branches ("all branches" view).
  const showBranch = new Set(rows.map((row) => row.branch_id)).size > 1;
  const days = new Set(rows.map((row) => dayKey(row.scheduled_start)));
  const years = new Set([...days].map((day) => day.slice(0, 4)));
  const dateFormatter =
    days.size > 1
      ? new Intl.DateTimeFormat(intlLocale(uiLocale), {
          day: "numeric",
          month: "short",
          ...(years.size > 1 ? { year: "numeric" } : {}),
          timeZone: APP_TIMEZONE,
        })
      : null;

  if (rows.length === 0) {
    return <EmptyState illustration="calendar" title={emptyMessage} />;
  }

  return (
    <ol className="relative">
      {rows.map((row, index) => {
        const closed = CLOSED.has(row.status);
        const isFirst = index === 0;
        const isLast = index === rows.length - 1;

        const card = (
          <>
            <div className="h-10 w-1 shrink-0 rounded-full" style={{ backgroundColor: row.visit_type_color }} aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {renderActions ? (
                  // The outer row is a plain div (not a Link) whenever actions
                  // are rendered — a Link can't safely wrap the interactive
                  // buttons that slot contains, so the name itself becomes
                  // the click-through-to-patient affordance instead.
                  <Link href={`/patients/${row.patient_id}`} className="truncate text-sm font-medium hover:underline">
                    {row.patient_name}
                  </Link>
                ) : (
                  <p className="truncate text-sm font-medium">{row.patient_name}</p>
                )}
                {row.is_emergency && <Badge variant="destructive">{emergencyLabel}</Badge>}
                {!row.is_emergency && row.priority === "urgent" && <Badge variant="destructive">{urgentLabel}</Badge>}
                {!row.is_emergency && row.priority === "high" && <Badge variant="outline">{highPriorityLabel}</Badge>}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {doctorPrefix} {row.doctor_name} · {row.visit_type_name}
                {row.chair_label ? ` · ${row.chair_label}` : ""}
                {showBranch && row.branch_name ? ` · ${row.branch_name}` : ""}
              </p>
            </div>
            <Badge variant={STATUS_BADGE_VARIANT[row.status]} className="shrink-0">
              <EnumLabel kind="appointmentStatus" value={row.status} />
            </Badge>
            {renderActions && <div className="shrink-0">{renderActions(row)}</div>}
          </>
        );

        const cardClassName = cn(
          "flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10 shadow-elevation-low",
          row.status === "in_treatment" && "ring-primary/35 shadow-elevation-high",
          (row.status === "checked_in" || row.status === "waiting") && "ring-gold/45",
          closed && "opacity-70",
        );

        return (
          <Fragment key={row.id}>
            {nowMarker && (
              <TimelineNowRow after={isFirst ? undefined : rows[index - 1].scheduled_start} before={row.scheduled_start} />
            )}
            <li className="grid grid-cols-[3.75rem_1rem_1fr] gap-x-2.5 sm:grid-cols-[4.5rem_1rem_1fr]">
              <div className="pt-3 text-end">
                {dateFormatter && (
                  <p className="text-[11px] font-medium text-gold-text">{dateFormatter.format(new Date(row.scheduled_start))}</p>
                )}
                <p className={cn("text-sm font-medium tabular-nums", closed ? "text-muted-foreground" : "text-foreground")}>
                  {formatTime(row.scheduled_start, uiLocale)}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">{formatTime(row.scheduled_end, uiLocale)}</p>
              </div>
              <div className="relative flex justify-center">
                {!(isFirst && isLast) && (
                  <span
                    aria-hidden="true"
                    className={cn("absolute w-px bg-border", isFirst ? "top-5 bottom-0" : isLast ? "top-0 h-5" : "inset-y-0")}
                  />
                )}
                <span className="relative z-[1] mt-[1.05rem] flex size-4 items-center justify-center">
                  <StatusNode status={row.status} />
                </span>
              </div>
              <div className="pb-2.5">
                {renderActions ? (
                  <div className={cardClassName}>{card}</div>
                ) : (
                  <Link href={`/patients/${row.patient_id}`} className={cn(cardClassName, cardHoverLift)}>
                    {card}
                  </Link>
                )}
              </div>
            </li>
            {nowMarker && isLast && <TimelineNowRow after={row.scheduled_start} />}
          </Fragment>
        );
      })}
    </ol>
  );
}
