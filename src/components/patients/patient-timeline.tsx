import Link from "next/link";
import { KhatamStar } from "@/components/brand/ornament";
import { Archive, ArchiveRestore, CalendarDays, FileMinus, FilePlus, MapPin, Pencil, PlusCircle, Receipt, RotateCcw, Stethoscope, Trash2, TriangleAlert, Wallet, type LucideIcon, ShieldCheck, Download, Eraser } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { InvoiceStatusBadge } from "@/components/billing/invoice-status-badge";
import { RecallStatusBadge } from "@/components/recalls/recall-status-badge";
import { STATUS_BADGE_VARIANT } from "@/components/appointments/todays-schedule";
import { formatCurrency } from "@/lib/billing/format";
import type { InvoiceListRow, PatientPaymentRow } from "@/lib/billing/queries";
import type { RecallListRow } from "@/lib/recalls/queries";
import type { ScheduleRow } from "@/lib/appointments/queries";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import {
  type AppointmentStatus,
  type AuditLogEntry,
  type PatientMedicalAlert,
  type PatientToothEvent,
  type ToothCondition,
  type ToothStatus,
  type TreatmentRecord,
  type VisitType,
} from "@/types/domain";
import { EnumLabel } from "@/components/enum-label";
import { getLocale, getTx } from "@/lib/i18n/server";
import { enumLabel } from "@/lib/i18n/enum-labels";
import { intlLocale } from "@/lib/i18n/format";
import { msg, type Tx } from "@/lib/i18n/ui-text";
import type { Locale } from "@/lib/i18n/types";

/** Dental Chart's two v1 event types (0029_dental_chart.sql), in plain language for the whole-patient feed — the Tooth Sheet shows the same events scoped to one tooth; this is the cross-tooth view. */
function dentalChartEventTitle(event: PatientToothEvent, tx: Tx, locale: Locale): string {
  const tooth = event.fdi_number;
  if (event.event_type === "observation") {
    return tx("Tooth {tooth}: {notes}", { tooth, notes: event.notes ?? tx("Observation recorded") });
  }
  if (event.status && event.status !== event.previous_status) {
    return tx("Tooth {tooth}: marked {status}", { tooth, status: enumLabel(locale, "toothStatus", event.status as ToothStatus) });
  }
  const healthy = enumLabel(locale, "toothCondition", "healthy");
  const from = event.previous_condition ? enumLabel(locale, "toothCondition", event.previous_condition as ToothCondition) : healthy;
  const to = event.condition ? enumLabel(locale, "toothCondition", event.condition as ToothCondition) : healthy;
  return tx("Tooth {tooth}: {from} → {to}", { tooth, from, to });
}

/** Recall entries read directly from the recalls rows (created_at/decided_at), not from audit_log — same "the timeline reads the entity's own timestamps" convention treatment records/appointments/invoices already use here. */
function recallStatusEventTitle(recall: RecallListRow, tx: Tx): string {
  const reason = recall.reason;
  switch (recall.status) {
    case "scheduled":
      return tx("Recall scheduled: {reason}", { reason });
    case "completed":
      return tx("Recall completed: {reason}", { reason });
    case "dismissed":
      return tx("Recall dismissed: {reason}", { reason });
    default:
      return tx("Recall updated: {reason}", { reason });
  }
}

/** Human-readable label for an audit_log `action` string. Falls back to the raw value. */
export function humanizeAuditAction(action: string, tx: Tx): string {
  const labels: Record<string, string> = {
    "patient.created": msg("Patient record created"),
    "patient.updated": msg("Patient details updated"),
    "patient.archived": msg("Patient archived"),
    "patient.restored": msg("Patient restored"),
    "patient.deleted": msg("Patient deleted"),
    "patient.file_uploaded": msg("File uploaded"),
    "patient.file_deleted": msg("File removed"),
    "patient.consent_recorded": msg("Consent recorded"),
    "patient.exported": msg("Patient data downloaded"),
    "patient.erased": msg("Personal data erased"),
    "patient.imported": msg("Patients imported"),
  };
  return labels[action] ? tx(labels[action]) : action;
}

const ACTION_ICONS: Record<string, LucideIcon> = {
  "patient.created": PlusCircle,
  "patient.updated": Pencil,
  "patient.archived": Archive,
  "patient.restored": ArchiveRestore,
  "patient.deleted": Trash2,
  "patient.file_uploaded": FilePlus,
  "patient.file_deleted": FileMinus,
  "patient.consent_recorded": ShieldCheck,
  "patient.exported": Download,
  "patient.erased": Eraser,
};

interface TimelineEntry {
  id: string;
  date: string;
  icon: LucideIcon;
  title: string;
  tone?: "default" | "destructive" | "warning";
  /** Reuses each entity's own existing status badge (InvoiceStatusBadge, appointments' STATUS_BADGE_VARIANT) rather than a new one per entry type. */
  badge?: ReactNode;
  /** Only set when the caller already knows the viewer can reach it — see the component doc comment. */
  link?: string;
}

function formatTimestamp(iso: string, locale: Locale): string {
  const date = new Date(iso);
  return date.toLocaleString(intlLocale(locale), {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatRelative(iso: string, tx: Tx, locale: Locale): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffSec = Math.round(diffMs / 1000);
  const diffMin = Math.round(diffSec / 60);
  const diffHour = Math.round(diffMin / 60);
  const diffDay = Math.round(diffHour / 24);

  if (diffSec < 60) return tx("just now");
  if (diffMin < 60) return tx(diffMin === 1 ? "1 min ago" : "{count} mins ago", { count: diffMin });
  if (diffHour < 24) return tx(diffHour === 1 ? "1 hour ago" : "{count} hours ago", { count: diffHour });
  if (diffDay < 30) return tx(diffDay === 1 ? "1 day ago" : "{count} days ago", { count: diffDay });
  return formatTimestamp(iso, locale);
}

/** Groups an already-sorted (newest/most-future first) entry list into reverse-chronological day/week/month buckets for scanability — pure display grouping, doesn't touch how the entries themselves were built or ordered. */
function periodLabel(iso: string, tx: Tx, locale: Locale): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);

  if (diffDays < 0) return tx("Upcoming");
  if (diffDays === 0) return tx("Today");
  if (diffDays === 1) return tx("Yesterday");
  if (diffDays < 7) return tx("This week");
  if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()) return tx("This month");
  return date.toLocaleDateString(intlLocale(locale), { month: "long", year: "numeric" });
}

function groupByPeriod<T extends { date: string }>(entries: T[], tx: Tx, locale: Locale): { label: string; entries: T[] }[] {
  const groups: { label: string; entries: T[] }[] = [];
  for (const entry of entries) {
    const label = periodLabel(entry.date, tx, locale);
    const current = groups[groups.length - 1];
    if (current && current.label === label) {
      current.entries.push(entry);
    } else {
      groups.push({ label, entries: [entry] });
    }
  }
  return groups;
}

/**
 * The unified patient history feed — audit trail, medical alerts,
 * treatments, appointments, invoices, and payments, merged into one
 * reverse-chronological list. Every optional prop below defaults to []
 * and is expected to already be permission-filtered by the caller (an
 * empty array when the viewer lacks the relevant permission) — this
 * component never checks permissions itself, same "gate the data, not the
 * component" split treatmentRecords already established. `link` is only
 * ever set on an entry when the caller already knows the viewer can reach
 * that destination (invoices are only passed in when canViewBilling is
 * true), so this component can render every `link` unconditionally without
 * its own authorization check.
 */
export async function PatientTimeline({
  auditEntries,
  alerts,
  treatmentRecords = [],
  visitTypes = [],
  appointments = [],
  invoices = [],
  payments = [],
  dentalChartEvents = [],
  recalls = [],
}: {
  auditEntries: AuditLogEntry[];
  alerts: PatientMedicalAlert[];
  treatmentRecords?: TreatmentRecord[];
  visitTypes?: VisitType[];
  appointments?: ScheduleRow[];
  invoices?: InvoiceListRow[];
  payments?: PatientPaymentRow[];
  dentalChartEvents?: PatientToothEvent[];
  recalls?: RecallListRow[];
}) {
  const tx = await getTx();
  const locale = await getLocale();
  const entries: TimelineEntry[] = [
    ...auditEntries.map((entry) => ({
      id: `audit-${entry.id}`,
      date: entry.created_at,
      icon: ACTION_ICONS[entry.action] ?? Pencil,
      title: humanizeAuditAction(entry.action, tx),
      tone:
        entry.action === "patient.deleted"
          ? ("destructive" as const)
          : entry.action === "patient.archived"
            ? ("warning" as const)
            : ("default" as const),
    })),
    ...alerts.map((alert) => ({
      id: `alert-${alert.id}`,
      date: alert.created_at,
      icon: TriangleAlert,
      title: tx("Medical alert added: {label}", { label: alert.label }),
      tone: alert.severity === "critical" ? ("destructive" as const) : ("warning" as const),
    })),
    ...treatmentRecords.map((record) => ({
      id: `treatment-${record.id}`,
      date: record.created_at,
      icon: Stethoscope,
      title: tx("Treatment recorded: {value}", { value: visitTypes.find((v) => v.id === record.visit_type_id)?.name ?? "Procedure" }),
      tone: "default" as const,
    })),
    ...appointments.map((appointment) => ({
      id: `appointment-${appointment.id}`,
      date: appointment.scheduled_start,
      icon: CalendarDays,
      title: tx("Appointment: {visittypename} with Dr. {doctorname}", { visittypename: appointment.visit_type_name, doctorname: appointment.doctor_name }),
      tone: "default" as const,
      badge: (
        <Badge variant={STATUS_BADGE_VARIANT[appointment.status as AppointmentStatus]}>
          <EnumLabel kind="appointmentStatus" value={appointment.status} />
        </Badge>
      ),
    })),
    ...invoices.map((invoice) => ({
      id: `invoice-${invoice.id}`,
      date: invoice.issued_date,
      icon: Receipt,
      title: tx("Invoice {invoicenumber} issued — {total}", { invoicenumber: invoice.invoice_number, total: formatCurrency(invoice.total) }),
      tone: "default" as const,
      badge: <InvoiceStatusBadge status={invoice.status} />,
      link: `/billing/invoices/${invoice.id}`,
    })),
    ...payments.map((payment) => ({
      id: `payment-${payment.id}`,
      date: payment.paid_at,
      icon: Wallet,
      title: tx("Payment received: {currency} ({invoicenumber})", { currency: formatCurrency(Number(payment.amount)), invoicenumber: payment.invoice_number }),
      tone: "default" as const,
    })),
    ...dentalChartEvents.map((event) => ({
      id: `tooth-event-${event.id}`,
      date: event.created_at,
      icon: MapPin,
      title: dentalChartEventTitle(event, tx, locale),
      // caries and a newly-missing tooth are both clinically notable facts
      // worth standing out from routine entries; filling/crown/etc. and
      // observations stay neutral, same distinction toothNeedsAttention()
      // already draws in the Dental Chart tab itself.
      tone:
        event.condition === "caries" || (event.event_type === "state_changed" && event.status === "missing")
          ? ("warning" as const)
          : ("default" as const),
    })),
    ...recalls.map((recall) => ({
      id: `recall-created-${recall.id}`,
      date: recall.created_at,
      icon: RotateCcw,
      title: tx("Recall created: {reason}", { reason: recall.reason }),
      tone: "default" as const,
      badge: <RecallStatusBadge status={recall.status} dueDate={recall.due_date} />,
    })),
    // Status-change entries use decided_at (set once, the first time status
    // leaves 'due' — see changeRecallStatus()), so a still-`due` recall
    // contributes only its creation entry above, never a duplicate.
    ...recalls
      .filter((recall) => recall.decided_at)
      .map((recall) => ({
        id: `recall-status-${recall.id}`,
        date: recall.decided_at as string,
        icon: RotateCcw,
        title: recallStatusEventTitle(recall, tx),
        tone: "default" as const,
        badge: <RecallStatusBadge status={recall.status} dueDate={recall.due_date} />,
      })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (entries.length === 0) {
    return (
      <EmptyState title={tx("No activity recorded for this patient yet.")} />
    );
  }

  const groups = groupByPeriod(entries, tx, locale);

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-3 flex items-center gap-1.5 text-xs font-medium tracking-wide text-gold-text uppercase">
            <KhatamStar className="size-3" />
            {group.label}
          </p>
          <ol className="relative space-y-0 border-s border-gold/30 ps-6">
            {group.entries.map((entry, index) => {
              const Icon = entry.icon;
              const content = (
                <div className="flex flex-col gap-0.5 pt-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="line-clamp-2 text-sm font-medium">{entry.title}</p>
                    {entry.badge}
                  </div>
                  <p className="text-xs text-muted-foreground" title={formatTimestamp(entry.date, locale)}>
                    {formatRelative(entry.date, tx, locale)}
                  </p>
                </div>
              );

              return (
                <li
                  key={entry.id}
                  className="royal-rise relative pb-5 last:pb-0"
                  style={{ animationDelay: `${Math.min(index, 10) * 45}ms` }}
                >
                  <span
                    className={cn(
                      "absolute -start-[calc(1.5rem+5px)] flex size-6 items-center justify-center rounded-full shadow-[0_0_0_4px_var(--color-background)] ring-1",
                      entry.tone === "destructive"
                        ? "bg-destructive/10 text-destructive ring-destructive/30"
                        : entry.tone === "warning"
                          ? "bg-warning/15 text-warning-text ring-warning/35"
                          : "bg-card text-primary ring-gold/40",
                    )}
                  >
                    <Icon className="size-3.5" />
                  </span>
                  {entry.link ? (
                    <Link href={entry.link} className="-m-1 block rounded-lg p-1 transition-colors hover:bg-muted/50">
                      {content}
                    </Link>
                  ) : (
                    content
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}
