"use client";

import { formatCurrency } from "@/lib/billing/format";
import { type CompensationEntryType, type CompensationRuleType } from "@/types/domain";
import { EnumLabel } from "@/components/enum-label";
import { useTx } from "@/components/locale-provider";
import type { Tx } from "@/lib/i18n/ui-text";

interface RateSnapshot {
  rule_type: CompensationRuleType;
  rule_config: Record<string, number>;
  invoice_subtotal: number;
  payment_amount: number;
  computed_amount: number;
}

function isRateSnapshot(value: unknown): value is RateSnapshot {
  return !!value && typeof value === "object" && "rule_type" in value && "computed_amount" in value;
}

function describeRule(type: CompensationRuleType, config: Record<string, number>, tx: Tx): string {
  if (type === "percentage") return tx("{rate}% of the invoice subtotal", { rate: config.rate ?? 0 });
  if (type === "fixed") return tx("a fixed {amount} per invoice", { amount: formatCurrency(config.amount ?? 0) });
  return tx("{amount} plus {rate}% of the invoice subtotal", { amount: formatCurrency(config.base_amount ?? 0), rate: config.rate ?? 0 });
}

/**
 * Renders straight from a doctor_earnings row's own rate_snapshot (0014_doctor_compensation.sql)
 * rather than the current compensation_rules row — a rule can be replaced after the fact, but the
 * snapshot captured at write time is what actually produced this entry's amount, and never changes.
 */
export function RateSnapshotDisclosure({
  entryType,
  rateSnapshot,
}: {
  entryType: CompensationEntryType;
  rateSnapshot: unknown;
}) {
  const tx = useTx();
  if (entryType === "unresolved" || !isRateSnapshot(rateSnapshot)) {
    return (
      <p className="text-sm text-muted-foreground">
        {tx("No compensation rate was configured for this procedure at the time of payment. Contact an admin or accountant to have it resolved.")}
      </p>
    );
  }

  const { rule_type, rule_config, invoice_subtotal, payment_amount, computed_amount } = rateSnapshot;

  return (
    <div className="space-y-1 text-sm text-muted-foreground">
      <p>
        <span className="font-medium text-foreground"><EnumLabel kind="compensationRuleType" value={rule_type} /></span> —{" "}
        {describeRule(rule_type, rule_config, tx)}.
      </p>
      <p>
        {tx("Invoice subtotal")}{" "}{formatCurrency(invoice_subtotal)}{tx(", this payment covered")}{" "}{formatCurrency(payment_amount)} {tx("of it, which computed to")}{" "}
        <span className="font-medium text-foreground">{formatCurrency(computed_amount)}</span> {tx("for this entry.")}
      </p>
    </div>
  );
}
