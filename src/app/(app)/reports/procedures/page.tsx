import { BackLink } from "@/components/layout/back-link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ReportDateRangeFilter } from "@/components/reports/report-date-range-filter";
import { formatCurrency } from "@/lib/billing/format";
import { getPaymentMethodDistribution, getProcedureRevenue } from "@/lib/reports/queries";
import { defaultReportRange } from "@/lib/reports/date-range";
import { listVisitTypes } from "@/lib/appointments/queries";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { EmptyState } from "@/components/ui/empty-state";
import { typography } from "@/lib/typography";
import { cn } from "@/lib/utils";
import { EnumLabel } from "@/components/enum-label";
import { getTx } from "@/lib/i18n/server";

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ProceduresReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tx = await getTx();
  await requirePermission([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.BILLING_VIEW]);

  const sp = await searchParams;
  const defaults = defaultReportRange();
  const range = {
    start: firstParam(sp.from) || defaults.start,
    end: firstParam(sp.to) || defaults.end,
  };

  const [procedureRevenue, paymentMethods, visitTypes] = await Promise.all([
    getProcedureRevenue(range),
    getPaymentMethodDistribution(range),
    listVisitTypes(),
  ]);

  const procedureRows = procedureRevenue
    .map((row) => ({
      ...row,
      name: row.visitTypeId ? (visitTypes.find((v) => v.id === row.visitTypeId)?.name ?? "—") : "Unattributed",
    }))
    .sort((a, b) => b.revenue - a.revenue);

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/reports" label={tx("Reports")} />
        <h1 className={cn("mt-1", typography.pageTitle)}>{tx("Procedures")}</h1>
        <p className="text-sm text-muted-foreground">{tx("Top procedures by revenue, and payment-method distribution.")}</p>
      </div>

      <ReportDateRangeFilter basePath="/reports/procedures" value={range} />

      <div>
        <h2 className="mb-2 text-sm font-medium">{tx("Top procedures")}</h2>
        {procedureRows.length === 0 ? (
          <EmptyState title={tx("No billing activity in this period.")} />
        ) : (
          <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("Procedure")}</TableHead>
                  <TableHead className="text-right">{tx("Appointments")}</TableHead>
                  <TableHead className="text-right">{tx("Revenue")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {procedureRows.map((row) => (
                  <TableRow key={row.visitTypeId ?? "unattributed"}>
                    <TableCell>{row.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.appointmentCount}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(row.revenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-2 text-sm font-medium">{tx("Payment methods")}</h2>
        {paymentMethods.length === 0 ? (
          <EmptyState title={tx("No payments recorded in this period.")} />
        ) : (
          <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("Method")}</TableHead>
                  <TableHead className="text-right">{tx("Payments")}</TableHead>
                  <TableHead className="text-right">{tx("Total")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paymentMethods
                  .sort((a, b) => b.total - a.total)
                  .map((row) => (
                    <TableRow key={row.method}>
                      <TableCell><EnumLabel kind="paymentMethod" value={row.method} /></TableCell>
                      <TableCell className="text-right tabular-nums">{row.count}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatCurrency(row.total)}</TableCell>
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
