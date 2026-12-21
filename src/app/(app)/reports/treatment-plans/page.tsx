import { BackLink } from "@/components/layout/back-link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/dashboard/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { ReportDateRangeFilter } from "@/components/reports/report-date-range-filter";
import { formatCurrency } from "@/lib/billing/format";
import { getPlanConversionSummary, getPlannedVsPerformedSummary } from "@/lib/reports/clinical-queries";
import { defaultReportRange } from "@/lib/reports/date-range";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import {
  TREATMENT_PLAN_ITEM_STATUS_LABELS,
  TREATMENT_PLAN_STATUS_LABELS,
  type TreatmentPlanItemStatus,
  type TreatmentPlanStatus,
} from "@/types/domain";
import { typography } from "@/lib/typography";
import { cn } from "@/lib/utils";
import { ClipboardList, ClockArrowUp, ListChecks, ListTodo } from "lucide-react";
import { EnumLabel } from "@/components/enum-label";
import { getTx } from "@/lib/i18n/server";
import type { Tx } from "@/lib/i18n/ui-text";

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatDays(value: number | null, tx: Tx): string {
  if (value === null) return "—";
  return tx(value === 1 ? "{days} day" : "{days} days", { days: value.toFixed(1) });
}

/**
 * Treatment Plan Conversion + Planned vs Performed. Every status count here
 * is the *current* status of plans/items created or decided in the
 * selected range — this repository keeps no status-history table for
 * treatment_plans/treatment_plan_items, so a true "status as of a past
 * date" figure isn't derivable, and this page never pretends otherwise
 * (see the explanatory copy below).
 */
export default async function TreatmentPlansReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tx = await getTx();
  await requirePermission([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.CLINICAL_VIEW]);

  const sp = await searchParams;
  const defaults = defaultReportRange();
  const range = {
    start: firstParam(sp.from) || defaults.start,
    end: firstParam(sp.to) || defaults.end,
  };

  const [conversion, plannedVsPerformed] = await Promise.all([
    getPlanConversionSummary(range),
    getPlannedVsPerformedSummary(range),
  ]);

  const planStatuses = Object.keys(TREATMENT_PLAN_STATUS_LABELS) as TreatmentPlanStatus[];
  const itemStatuses = Object.keys(TREATMENT_PLAN_ITEM_STATUS_LABELS) as TreatmentPlanItemStatus[];

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/reports" label={tx("Reports")} />
        <h1 className={cn("mt-1", typography.pageTitle)}>{tx("Treatment Plans")}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          {tx("Plan and item counts reflect their current status — this clinic doesn't keep a history of past status changes, so these are current statuses for plans and items created or decided within the selected range, not a snapshot as of a past date.")}
        </p>
      </div>

      <ReportDateRangeFilter basePath="/reports/treatment-plans" value={range} />

      <div>
        <h2 className="mb-2 text-sm font-medium">{tx("Treatment Plan Conversion")}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label={tx("Plans created")} value={conversion.plansCreated} icon={ClipboardList} />
          <StatCard
            label={tx("Avg. time to decision")}
            value={formatDays(conversion.averageDaysToDecision, tx)}
            icon={ClockArrowUp}
            hint={tx("Average days from an item being proposed to being accepted, postponed, or rejected")}
          />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-xs text-muted-foreground">{tx("Plans by current status")}</p>
            {conversion.plansCreated === 0 ? (
              <EmptyState title={tx("No treatment plans created in this period.")} />
            ) : (
              <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tx("Status")}</TableHead>
                      <TableHead className="text-right">{tx("Plans")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {planStatuses.map((status) => (
                      <TableRow key={status}>
                        <TableCell><EnumLabel kind="treatmentPlanStatus" value={status} /></TableCell>
                        <TableCell className="text-right tabular-nums">{conversion.plansByStatus[status] ?? 0}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>

          <div>
            <p className="mb-2 text-xs text-muted-foreground">{tx("Item disposition")}</p>
            {Object.keys(conversion.itemsByStatus).length === 0 ? (
              <EmptyState title={tx("No proposed or decided items in this period.")} />
            ) : (
              <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tx("Status")}</TableHead>
                      <TableHead className="text-right">{tx("Items")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {itemStatuses.map((status) => (
                      <TableRow key={status}>
                        <TableCell><EnumLabel kind="treatmentPlanItemStatus" value={status} /></TableCell>
                        <TableCell className="text-right tabular-nums">{conversion.itemsByStatus[status] ?? 0}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>
      </div>

      <div>
        <h2 className="mb-2 text-sm font-medium">{tx("Planned vs. Performed Treatment")}</h2>
        <p className="mb-3 text-xs text-muted-foreground">
          {tx("Items proposed in the selected period, and whether they've since been fulfilled by at least one treatment record. Rejected items are excluded — a declined item isn't remaining work.")}
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label={tx("Items fulfilled")} value={plannedVsPerformed.fulfilledCount} icon={ListChecks} />
          <StatCard label={tx("Items unfulfilled")} value={plannedVsPerformed.unfulfilledCount} icon={ListTodo} />
          <StatCard
            label={tx("Estimated unfulfilled treatment")}
            value={formatCurrency(plannedVsPerformed.unfulfilledEstimatedValue)}
            icon={ClockArrowUp}
            hint={tx("Estimated — not billed")}
          />
          <StatCard
            label={tx("Ad-hoc performed treatment")}
            value={plannedVsPerformed.adHocPerformedCount}
            icon={ClipboardList}
            hint={tx("Treatment records with no linked plan item — recorded separately, never counted as planned")}
          />
        </div>
      </div>
    </div>
  );
}
