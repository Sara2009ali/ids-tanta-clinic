"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { HandCoins, Loader2, Pencil, X } from "lucide-react";

import { closeCompensationRule } from "@/lib/compensation/actions";
import { SetCompensationRuleSheet } from "@/components/compensation/set-compensation-rule-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatCurrency } from "@/lib/billing/format";
import { type CompensationRule, type CompensationRuleType } from "@/types/domain";
import type { CompensationRuleConfig } from "@/lib/compensation/calculations";
import type { DoctorOption } from "@/lib/patients/queries";
import type { VisitType } from "@/types/domain";
import { EmptyState } from "@/components/ui/empty-state";
import { EnumLabel } from "@/components/enum-label";
import { useTx } from "@/components/locale-provider";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";

function describeConfig(type: CompensationRuleType, config: CompensationRuleConfig): string {
  if (type === "percentage") return `${(config as { rate: number }).rate}%`;
  if (type === "fixed") return formatCurrency((config as { amount: number }).amount);
  const hybrid = config as { base_amount?: number; rate?: number };
  return `${formatCurrency(hybrid.base_amount ?? 0)} + ${hybrid.rate ?? 0}%`;
}

function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale));
}

export function CompensationRulesTable({
  rules,
  doctors,
  visitTypes,
  canManage,
  mode,
  hasFilters = false,
}: {
  rules: CompensationRule[];
  doctors: DoctorOption[];
  visitTypes: VisitType[];
  canManage: boolean;
  mode: "active" | "history";
  /** True when the (already-filtered) `rules` array reflects active search/filter params, not just an empty clinic — changes the empty-state copy. */
  hasFilters?: boolean;
}) {
  const tx = useTx();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [replacingRule, setReplacingRule] = useState<CompensationRule | null>(null);
  const [closingRule, setClosingRule] = useState<CompensationRule | null>(null);

  function handleClose() {
    if (!closingRule) return;
    startTransition(async () => {
      const formData = new FormData();
      const result = await closeCompensationRule(closingRule.id, formData);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(tx("Rate closed"));
        setClosingRule(null);
        router.refresh();
      }
    });
  }

  if (rules.length === 0) {
    const noFilterAndActive = !hasFilters && mode === "active";
    return (
      <EmptyState
        icon={HandCoins}
        title={
          hasFilters
            ? tx("No rules match these filters.")
            : mode === "active"
              ? tx("No active compensation rules yet.")
              : tx("No rate changes yet.")
        }
        description={
          hasFilters
            ? tx("Try widening your search or clearing a filter to see more results.")
            : noFilterAndActive
              ? tx("Set a rate for a doctor, a procedure, or the whole clinic — every appointment billed after that is compensated automatically.")
              : undefined
        }
        action={noFilterAndActive && canManage && <SetCompensationRuleSheet doctors={doctors} visitTypes={visitTypes} />}
      />
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tx("Doctor")}</TableHead>
              <TableHead>{tx("Procedure")}</TableHead>
              <TableHead>{tx("Type")}</TableHead>
              <TableHead>{tx("Rate")}</TableHead>
              <TableHead>{tx("Effective")}</TableHead>
              {mode === "history" && <TableHead>{tx("Status")}</TableHead>}
              {mode === "active" && canManage && <TableHead className="text-end">{tx("Actions")}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rules.map((rule) => {
              const doctorName = rule.doctor_id
                ? tx("Dr. {name}", { name: doctors.find((d) => d.id === rule.doctor_id)?.full_name ?? "—" })
                : tx("All doctors");
              const procedureName = rule.visit_type_id
                ? (visitTypes.find((v) => v.id === rule.visit_type_id)?.name ?? "—")
                : tx("All procedures");
              const type = rule.type as CompensationRuleType;

              return (
                <TableRow key={rule.id}>
                  <TableCell>{doctorName}</TableCell>
                  <TableCell>{procedureName}</TableCell>
                  <TableCell><EnumLabel kind="compensationRuleType" value={type} /></TableCell>
                  <TableCell className="tabular-nums">
                    {describeConfig(type, rule.config as CompensationRuleConfig)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(rule.effective_from, tx.locale)}
                    {rule.effective_to ? ` – ${formatDate(rule.effective_to, tx.locale)}` : ""}
                  </TableCell>
                  {mode === "history" && (
                    <TableCell>
                      {rule.effective_to ? (
                        <Badge variant="outline">{tx("Closed")}</Badge>
                      ) : (
                        <Badge variant="secondary">{tx("Active")}</Badge>
                      )}
                    </TableCell>
                  )}
                  {mode === "active" && canManage && (
                    <TableCell className="text-end">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setReplacingRule(rule)}>
                          <Pencil className="size-3.5" />
                          {tx("Replace")}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setClosingRule(rule)}>
                          <X className="size-3.5" />
                          {tx("Close")}
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {replacingRule && (
        <SetCompensationRuleSheet
          doctors={doctors}
          visitTypes={visitTypes}
          existingRule={replacingRule}
          open={!!replacingRule}
          onOpenChange={(open) => !open && setReplacingRule(null)}
        />
      )}

      <AlertDialog open={!!closingRule} onOpenChange={(open) => !open && setClosingRule(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tx("Close this rate?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {closingRule?.doctor_id
                ? tx("Dr. {name}", { name: doctors.find((d) => d.id === closingRule.doctor_id)?.full_name ?? "—" })
                : tx("All doctors")}{" "}
              {tx("will no longer be compensated for")}{" "}
              {closingRule?.visit_type_id
                ? (visitTypes.find((v) => v.id === closingRule.visit_type_id)?.name ?? tx("this procedure"))
                : tx("any procedure")}{" "}
              {tx("under this rule going forward. This doesn't affect anything already earned.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{tx("Cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={pending} onClick={handleClose}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {tx("Close rate")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
