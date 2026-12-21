"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RateSnapshotDisclosure } from "@/components/compensation/rate-snapshot-disclosure";
import { formatCurrency } from "@/lib/billing/format";
import type { CompensationEntryType, CompensationRule, DoctorEarning, VisitType } from "@/types/domain";
import { EmptyState } from "@/components/ui/empty-state";
import { useTx } from "@/components/locale-provider";
import { msg } from "@/lib/i18n/ui-text";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";
import { useEnumLabels } from "@/components/enum-label";


const ENTRY_TYPE_BADGE_VARIANT: Record<CompensationEntryType, "default" | "secondary" | "outline" | "destructive"> = {
  earning: "secondary",
  reversal: "destructive",
  correction: "outline",
  unresolved: "destructive",
};

function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale));
}

/** Resolved via the doctor's own rule set, not a new query — a rule row already carries visit_type_id. */
function procedureNameFor(earning: DoctorEarning, rules: CompensationRule[], visitTypes: VisitType[]): string {
  if (!earning.compensation_rule_id) return "—";
  const rule = rules.find((r) => r.id === earning.compensation_rule_id);
  if (!rule) return "—";
  if (!rule.visit_type_id) return msg("All procedures");
  return visitTypes.find((v) => v.id === rule.visit_type_id)?.name ?? "—";
}

function statusFor(earning: DoctorEarning): { label: string; variant: "default" | "secondary" | "outline" } {
  if (earning.voided_at) return { label: msg("Voided"), variant: "outline" };
  if (earning.settlement_id) return { label: msg("Settled"), variant: "secondary" };
  return { label: msg("Pending"), variant: "default" };
}

export function MyCompensationEarningsTable({
  earnings,
  rules,
  visitTypes,
  emptyMessage,
}: {
  earnings: DoctorEarning[];
  rules: CompensationRule[];
  visitTypes: VisitType[];
  emptyMessage: string;
}) {
  const tx = useTx();
  const enumLabelMaps = useEnumLabels();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (earnings.length === 0) {
    return (
      <EmptyState title={emptyMessage} />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">
              <span className="sr-only">{tx("Expand")}</span>
            </TableHead>
            <TableHead>{tx("Date")}</TableHead>
            <TableHead>{tx("Procedure")}</TableHead>
            <TableHead>{tx("Type")}</TableHead>
            <TableHead className="text-right">{tx("Amount")}</TableHead>
            <TableHead>{tx("Status")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {earnings.map((earning) => {
            const entryType = earning.entry_type as CompensationEntryType;
            const isExpanded = expanded.has(earning.id);
            const status = statusFor(earning);

            return (
              <Fragment key={earning.id}>
                <TableRow>
                  <TableCell>
                    <Button variant="ghost" size="sm" onClick={() => toggle(earning.id)}>
                      {isExpanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                      <span className="sr-only">{tx("Why this amount")}</span>
                    </Button>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(earning.created_at, tx.locale)}</TableCell>
                  <TableCell>{tx(procedureNameFor(earning, rules, visitTypes))}</TableCell>
                  <TableCell>
                    <Badge variant={ENTRY_TYPE_BADGE_VARIANT[entryType]}>{enumLabelMaps.compensationEntryType[entryType]}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(Number(earning.amount))}</TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{tx(status.label)}</Badge>
                  </TableCell>
                </TableRow>
                {isExpanded && (
                  <TableRow>
                    <TableCell colSpan={6} className="bg-muted/30">
                      <RateSnapshotDisclosure entryType={entryType} rateSnapshot={earning.rate_snapshot} />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
