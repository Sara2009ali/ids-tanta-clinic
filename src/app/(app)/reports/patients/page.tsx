import { UserPlus, Users } from "lucide-react";
import { BackLink } from "@/components/layout/back-link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/dashboard/stat-card";
import { ReportDateRangeFilter } from "@/components/reports/report-date-range-filter";
import { getPatientGrowth, getPatientRetentionSummary } from "@/lib/reports/queries";
import { defaultReportRange } from "@/lib/reports/date-range";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { EmptyState } from "@/components/ui/empty-state";
import { typography } from "@/lib/typography";
import { cn } from "@/lib/utils";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatDay(day: string, locale: Locale): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(intlLocale(locale));
}

export default async function PatientsReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tx = await getTx();
  await requirePermission([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.PATIENTS_VIEW]);

  const sp = await searchParams;
  const defaults = defaultReportRange();
  const range = {
    start: firstParam(sp.from) || defaults.start,
    end: firstParam(sp.to) || defaults.end,
  };

  const [growth, retention] = await Promise.all([getPatientGrowth(range), getPatientRetentionSummary(range)]);

  const totalNew = growth.reduce((sum, point) => sum + point.count, 0);

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/reports" label={tx("Reports")} />
        <h1 className={cn("mt-1", typography.pageTitle)}>{tx("Patients")}</h1>
        <p className="text-sm text-muted-foreground">{tx("Growth, new vs. returning.")}</p>
      </div>

      <ReportDateRangeFilter basePath="/reports/patients" value={range} />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={tx("New patients")} value={totalNew} icon={UserPlus} />
        <StatCard label={tx("Seen this period")} value={retention.newCount + retention.returningCount} icon={Users} />
        <StatCard label={tx("Returning")} value={retention.returningCount} icon={Users} />
      </div>

      <div>
        <h2 className="mb-2 text-sm font-medium">{tx("New patients by day")}</h2>
        {growth.length === 0 ? (
          <EmptyState title={tx("No new patients registered in this period.")} />
        ) : (
          <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("Day")}</TableHead>
                  <TableHead className="text-right">{tx("New patients")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {growth.map((point) => (
                  <TableRow key={point.day}>
                    <TableCell>{formatDay(point.day, tx.locale)}</TableCell>
                    <TableCell className="text-right tabular-nums">{point.count}</TableCell>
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
