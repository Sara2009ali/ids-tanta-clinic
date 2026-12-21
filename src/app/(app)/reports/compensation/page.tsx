import Link from "next/link";
import { ArrowRight, AlertCircle, FileWarning, HandCoins, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BackLink } from "@/components/layout/back-link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/dashboard/stat-card";
import { formatCurrency } from "@/lib/billing/format";
import { getClinicCompensationSummary, getDoctorsPendingTotals } from "@/lib/compensation/queries";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { EmptyState } from "@/components/ui/empty-state";
import { typography } from "@/lib/typography";
import { cn } from "@/lib/utils";
import { getTx } from "@/lib/i18n/server";

/**
 * A thin Reports lens over Compensation's own numbers — every figure here
 * is getClinicCompensationSummary()/getDoctorsPendingTotals() called
 * directly, not reimplemented, so it's always "this month," exactly what
 * /compensation's own dashboard already shows. No date-range filter here:
 * building one would mean adding range parameters to Compensation's own
 * queries, which is a change to existing, working Compensation code this
 * phase was explicitly not authorized to make.
 */
export default async function CompensationReportPage() {
  const tx = await getTx();
  await requirePermission([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.COMPENSATION_VIEW]);

  const [summary, doctorTotals] = await Promise.all([getClinicCompensationSummary(), getDoctorsPendingTotals()]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <BackLink href="/reports" label={tx("Reports")} />
          <h1 className={cn("mt-1", typography.pageTitle)}>{tx("Compensation")}</h1>
          <p className="text-sm text-muted-foreground">{tx("This month's clinic-wide compensation summary.")}</p>
        </div>
        <Button variant="outline" render={<Link href="/compensation" />}>
          {tx("Open Compensation")}
          <ArrowRight className="size-4 rtl:rotate-180" />
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={tx("Pending")} value={formatCurrency(summary.pendingTotal)} icon={Wallet} />
        <StatCard label={tx("Settled This Month")} value={formatCurrency(summary.settledThisMonthTotal)} icon={HandCoins} />
        <StatCard label={tx("Unresolved Entries")} value={summary.unresolvedCount} icon={FileWarning} />
        <StatCard label={tx("Active Rules")} value={summary.activeRulesCount} icon={AlertCircle} />
      </div>

      <div>
        <h2 className="mb-2 text-sm font-medium">{tx("Doctors with pending earnings")}</h2>
        {doctorTotals.length === 0 ? (
          <EmptyState title={tx("No pending earnings right now.")} />
        ) : (
          <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("Doctor")}</TableHead>
                  <TableHead className="text-right">{tx("Pending")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {doctorTotals.map((doctor) => (
                  <TableRow key={doctor.doctorId}>
                    <TableCell>
                      <Link href={`/compensation/doctors/${doctor.doctorId}`} className="hover:underline">
                        {tx("Dr.")}{" "}{doctor.fullName}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(doctor.pendingTotal)}</TableCell>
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
