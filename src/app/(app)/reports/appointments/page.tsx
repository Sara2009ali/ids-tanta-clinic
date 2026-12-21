import { CalendarDays, UserX, XCircle } from "lucide-react";
import { BackLink } from "@/components/layout/back-link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/dashboard/stat-card";
import { ReportDateRangeFilter } from "@/components/reports/report-date-range-filter";
import { CategoryBarChart } from "@/components/reports/category-bar-chart-loader";
import { getCancellationHistory, getCancellationStats } from "@/lib/reports/queries";
import { getScheduleForRange } from "@/lib/appointments/queries";
import { rangeToTimestampBounds, defaultReportRange } from "@/lib/reports/date-range";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { APPOINTMENT_STATUS_LABELS, type AppointmentStatus } from "@/types/domain";
import { EmptyState } from "@/components/ui/empty-state";
import { typography } from "@/lib/typography";
import { cn } from "@/lib/utils";
import { EnumLabel } from "@/components/enum-label";
import { enumLabels } from "@/lib/i18n/enum-labels";
import { getLocale } from "@/lib/i18n/server";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatDateTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(intlLocale(locale), { dateStyle: "medium", timeStyle: "short" });
}

export default async function AppointmentsReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tx = await getTx();
  await requirePermission([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.APPOINTMENTS_VIEW]);
  const statusLabels = enumLabels(await getLocale()).appointmentStatus;

  const sp = await searchParams;
  const defaults = defaultReportRange();
  const range = {
    start: firstParam(sp.from) || defaults.start,
    end: firstParam(sp.to) || defaults.end,
  };
  const { startIso, endIsoExclusive } = rangeToTimestampBounds(range);

  const [schedule, cancellationStats, cancellationHistory] = await Promise.all([
    getScheduleForRange(startIso, endIsoExclusive),
    getCancellationStats(range),
    getCancellationHistory(range),
  ]);

  const cancellationRate =
    cancellationStats.totalCount > 0
      ? Math.round(((cancellationStats.cancelledCount + cancellationStats.noShowCount) / cancellationStats.totalCount) * 100)
      : 0;

  const countsByStatus = new Map<AppointmentStatus, number>();
  for (const row of schedule) {
    const status = row.status as AppointmentStatus;
    countsByStatus.set(status, (countsByStatus.get(status) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/reports" label={tx("Reports")} />
        <h1 className={cn("mt-1", typography.pageTitle)}>{tx("Appointments")}</h1>
        <p className="text-sm text-muted-foreground">{tx("Volume, cancellations, and no-shows.")}</p>
      </div>

      <ReportDateRangeFilter basePath="/reports/appointments" value={range} />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={tx("Appointments")} value={schedule.length} icon={CalendarDays} />
        <StatCard label={tx("Cancelled")} value={cancellationStats.cancelledCount} icon={XCircle} />
        <StatCard label={tx("No-shows")} value={cancellationStats.noShowCount} icon={UserX} hint={tx("{cancellationRate}% of appointments", { cancellationRate: cancellationRate })} />
      </div>

      <div>
        <h2 className="mb-2 text-sm font-medium">{tx("By status")}</h2>
        {schedule.length === 0 ? (
          <EmptyState title={tx("No appointments in this period.")} />
        ) : (
          <div className="space-y-4">
            <CategoryBarChart
              data={(Object.keys(APPOINTMENT_STATUS_LABELS) as AppointmentStatus[])
                .filter((status) => (countsByStatus.get(status) ?? 0) > 0)
                .map((status) => ({ label: statusLabels[status], value: countsByStatus.get(status) ?? 0 }))}
            />
            <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tx("Status")}</TableHead>
                    <TableHead className="text-right">{tx("Count")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(Object.keys(APPOINTMENT_STATUS_LABELS) as AppointmentStatus[])
                    .filter((status) => (countsByStatus.get(status) ?? 0) > 0)
                    .map((status) => (
                      <TableRow key={status}>
                        <TableCell><EnumLabel kind="appointmentStatus" value={status} /></TableCell>
                        <TableCell className="text-right tabular-nums">{countsByStatus.get(status) ?? 0}</TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-2 text-sm font-medium">{tx("Cancellations & no-shows")}</h2>
        {cancellationHistory.length === 0 ? (
          <EmptyState title={tx("No cancellations or no-shows in this period.")} />
        ) : (
          <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("When")}</TableHead>
                  <TableHead>{tx("Outcome")}</TableHead>
                  <TableHead>{tx("Reason")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cancellationHistory.map((row, i) => (
                  <TableRow key={`${row.appointmentId}-${i}`}>
                    <TableCell className="text-muted-foreground">{formatDateTime(row.changedAt, tx.locale)}</TableCell>
                    <TableCell>{row.toStatus === "no_show" ? tx("No-show") : tx("Cancelled")}</TableCell>
                    <TableCell className="text-muted-foreground">{row.note ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
