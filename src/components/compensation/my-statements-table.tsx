"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { MyCompensationEarningsTable } from "@/components/compensation/my-compensation-earnings-table";
import { formatCurrency } from "@/lib/billing/format";
import type { CompensationRule, DoctorEarning, DoctorSettlement, VisitType } from "@/types/domain";
import { EmptyState } from "@/components/ui/empty-state";
import { useTx } from "@/components/locale-provider";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";

function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale));
}

export function MyStatementsTable({
  settlements,
  earnings,
  rules,
  visitTypes,
}: {
  settlements: DoctorSettlement[];
  /** Full ledger, already fetched once for the Earnings tab — filtered per settlement here rather than re-querying. */
  earnings: DoctorEarning[];
  rules: CompensationRule[];
  visitTypes: VisitType[];
}) {
  const tx = useTx();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (settlements.length === 0) {
    return (
      <EmptyState title={tx("No settlement statements yet. Your first statement will appear here once your earnings are settled.")} />
    );
  }

  return (
    <div className="space-y-3">
      {settlements.map((settlement) => {
        const isExpanded = expanded.has(settlement.id);
        const sweptEntries = earnings.filter((entry) => entry.settlement_id === settlement.id);

        return (
          <div key={settlement.id} className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
            <button
              type="button"
              onClick={() => toggle(settlement.id)}
              className="flex w-full items-center justify-between gap-4 px-4 py-3 text-start hover:bg-accent/40"
            >
              <div className="flex items-center gap-2 text-sm font-medium">
                {isExpanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                {formatDate(settlement.period_start, tx.locale)} – {formatDate(settlement.period_end, tx.locale)}
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span>{tx("Settled")}{" "}{formatDate(settlement.settled_at, tx.locale)}</span>
                <span className="font-medium text-foreground tabular-nums">
                  {formatCurrency(Number(settlement.total_amount))}
                </span>
              </div>
            </button>
            {isExpanded && (
              <div className="border-t border-border p-3">
                <MyCompensationEarningsTable
                  earnings={sweptEntries}
                  rules={rules}
                  visitTypes={visitTypes}
                  emptyMessage={tx("No entries recorded for this statement.")}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
