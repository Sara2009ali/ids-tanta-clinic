import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { TreatmentPlanStatusBadge } from "@/components/treatment-plans/treatment-plan-status-badge";
import { NewTreatmentPlanButton } from "@/components/treatment-plans/new-treatment-plan-button";
import { formatCurrency } from "@/lib/billing/format";
import { typography } from "@/lib/typography";
import { cn } from "@/lib/utils";
import type { TreatmentPlanListRow } from "@/lib/treatment-plans/queries";
import type { TreatmentPlanStatus } from "@/types/domain";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";
import { makeTx, msg, type Tx } from "@/lib/i18n/ui-text";

function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale), { month: "short", day: "numeric", year: "numeric" });
}

export function planTitle(plan: { title: string | null; created_at: string }, locale: Locale): string {
  return plan.title || makeTx(locale)(msg("Treatment Plan · {date}"), { date: formatDate(plan.created_at, locale) });
}

/** Active plans surface first, then draft, then the historical (completed/abandoned) ones — so "which plan is current" never depends on scanning dates. Ties keep the query's own most-recent-first order. */
const STATUS_SORT_PRIORITY: Record<TreatmentPlanStatus, number> = { active: 0, draft: 1, completed: 2, abandoned: 3 };

function sortPlans(plans: TreatmentPlanListRow[]): TreatmentPlanListRow[] {
  return [...plans].sort(
    (a, b) => STATUS_SORT_PRIORITY[a.status as TreatmentPlanStatus] - STATUS_SORT_PRIORITY[b.status as TreatmentPlanStatus],
  );
}

function summaryLine(plan: TreatmentPlanListRow, tx: Tx): string {
  if (plan.itemCount === 0) return tx("No procedures yet");
  return tx(plan.itemCount === 1 ? "{count} procedure · {accepted} accepted · {completed} completed" : "{count} procedures · {accepted} accepted · {completed} completed", {
    count: plan.itemCount,
    accepted: plan.acceptedCount,
    completed: plan.completedCount,
  });
}

/**
 * Compact, at-a-glance list — the full editing workspace lives on the
 * dedicated detail page, not here (same two-tier split Patient Profile
 * already uses for Invoices). Cards, not a table: a plan is a clinical
 * document with its own status and progress, not a row of comparable
 * columns, and cards stack cleanly on mobile instead of forcing a
 * horizontal-scrolling table.
 */
export async function TreatmentPlansList({
  patientId,
  plans,
  canEdit,
}: {
  patientId: string;
  plans: TreatmentPlanListRow[];
  canEdit: boolean;
}) {
  const tx = await getTx();
  if (plans.length === 0) {
    return (
      <EmptyState
        title={tx("No treatment plans yet")}
        description={tx("Treatment Plans let you propose, sequence, and track procedures for this patient before anything is performed.")}
        action={canEdit ? <NewTreatmentPlanButton patientId={patientId} /> : undefined}
      />
    );
  }

  const sortedPlans = sortPlans(plans);

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex justify-end">
          <NewTreatmentPlanButton patientId={patientId} />
        </div>
      )}

      <div className="space-y-2">
        {sortedPlans.map((plan) => {
          const status = plan.status as TreatmentPlanStatus;
          return (
            <Link
              key={plan.id}
              href={`/patients/${patientId}/treatment-plans/${plan.id}`}
              className={cn(
                "flex items-center justify-between gap-4 rounded-xl border border-border p-4 transition-colors hover:bg-muted/40",
                status === "active" && "border-s-2 border-s-primary",
              )}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-medium">{planTitle(plan, tx.locale)}</p>
                  <TreatmentPlanStatusBadge status={status} />
                </div>
                <p className={typography.caption}>{summaryLine(plan, tx)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <div className="text-end">
                  {plan.estimatedTotal > 0 && (
                    <p className="text-sm font-medium tabular-nums">{formatCurrency(plan.estimatedTotal)}</p>
                  )}
                  <p className={typography.caption}>{formatDate(plan.created_at, tx.locale)}</p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden="true" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
