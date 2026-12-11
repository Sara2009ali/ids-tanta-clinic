"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { saveInvoiceInstallments } from "@/lib/billing/actions";
import { formatCurrency } from "@/lib/billing/format";
import {
  allocateInstallments,
  buildEqualPlan,
  planTotal,
  summarizeInstallments,
  type InstallmentStatus,
} from "@/lib/billing/installments";
import type { InvoiceInstallmentRow } from "@/lib/billing/queries";
import { formatShortDate } from "@/lib/i18n/format";
import { en } from "@/lib/i18n/en";
import { localIsoDate } from "@/lib/time/local-date";

interface DraftRow {
  dueDate: string;
  amount: string;
}

const STATUS_VARIANT: Record<InstallmentStatus, "success" | "warning" | "destructive" | "secondary"> = {
  paid: "success",
  partially_paid: "warning",
  upcoming: "secondary",
  overdue: "destructive",
};

function firstOfNextMonth(): string {
  const now = new Date();
  return localIsoDate(new Date(now.getFullYear(), now.getMonth() + 1, 1));
}

export function InvoiceInstallments({
  invoiceId,
  installments,
  invoiceTotal,
  paidAmount,
  canEdit,
  canHavePlan,
}: {
  invoiceId: string;
  installments: InvoiceInstallmentRow[];
  invoiceTotal: number;
  paidAmount: number;
  canEdit: boolean;
  /** Issued and not fully paid: the only state the database accepts a plan in. */
  canHavePlan: boolean;
}) {
  // English for now, like the rest of the invoice page; the Arabic text is
  // already in the dictionary for when this screen is switched over.
  const locale = "en";
  const t = en.installments;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [count, setCount] = useState("3");
  const [firstDue, setFirstDue] = useState(firstOfNextMonth);
  const [rows, setRows] = useState<DraftRow[]>([]);

  const allocated = useMemo(
    () =>
      allocateInstallments(
        installments.map((i) => ({ id: i.id, sequence: i.sequence, dueDate: i.due_date, amount: i.amount })),
        paidAmount,
        localIsoDate(),
      ),
    [installments, paidAmount],
  );
  const summary = summarizeInstallments(allocated);

  const statusLabel: Record<InstallmentStatus, string> = {
    paid: t.statusPaid,
    partially_paid: t.statusPartiallyPaid,
    upcoming: t.statusUpcoming,
    overdue: t.statusOverdue,
  };

  const draftPlan = rows.map((row) => ({ dueDate: row.dueDate, amount: Number(row.amount) || 0 }));
  const draftTotal = planTotal(draftPlan);
  const draftMatches = rows.length > 0 && draftTotal === invoiceTotal && rows.every((r) => r.dueDate && Number(r.amount) > 0);

  function startEditing() {
    setRows(
      installments.length > 0
        ? installments.map((i) => ({ dueDate: i.due_date, amount: String(i.amount) }))
        : buildEqualPlan(invoiceTotal, Number(count) || 1, firstDue).map((p) => ({ dueDate: p.dueDate, amount: String(p.amount) })),
    );
    setEditing(true);
  }

  function generate() {
    setRows(
      buildEqualPlan(invoiceTotal, Math.min(60, Math.max(1, Number(count) || 1)), firstDue).map((p) => ({
        dueDate: p.dueDate,
        amount: String(p.amount),
      })),
    );
  }

  function updateRow(index: number, patch: Partial<DraftRow>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function submit(items: Array<{ due_date: string; amount: number }>, successMessage: string) {
    startTransition(async () => {
      const result = await saveInvoiceInstallments(invoiceId, items);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(successMessage);
      setEditing(false);
      router.refresh();
    });
  }

  if (editing) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="installment-count">{t.countLabel}</Label>
            <Input
              id="installment-count"
              type="number"
              min={1}
              max={60}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className="w-28"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="installment-first-due">{t.firstDueLabel}</Label>
            <Input id="installment-first-due" type="date" value={firstDue} onChange={(e) => setFirstDue(e.target.value)} />
          </div>
          <Button type="button" variant="outline" onClick={generate}>
            {t.generate}
          </Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>{t.dueDate}</TableHead>
              <TableHead>{t.amount}</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={index}>
                <TableCell className="tabular-nums">{index + 1}</TableCell>
                <TableCell>
                  <Input type="date" value={row.dueDate} onChange={(e) => updateRow(index, { dueDate: e.target.value })} />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    value={row.amount}
                    onChange={(e) => updateRow(index, { amount: e.target.value })}
                    className="w-36"
                  />
                </TableCell>
                <TableCell>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t.removeRow.replace("{n}", String(index + 1))}
                    onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRows((current) => [...current, { dueDate: firstDue, amount: "" }])}
        >
          <Plus className="size-4" />
          {t.addRow}
        </Button>

        <p className={draftMatches ? "text-sm text-muted-foreground" : "text-sm text-destructive"} aria-live="polite">
          {t.planTotal.replace("{plan}", formatCurrency(draftTotal)).replace("{total}", formatCurrency(invoiceTotal))}
          {!draftMatches && rows.length > 0 ? ` — ${t.mismatch}` : ""}
        </p>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={pending || !draftMatches}
            onClick={() =>
              submit(
                rows.map((row) => ({ due_date: row.dueDate, amount: Number(row.amount) })),
                t.saved,
              )
            }
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            {t.save}
          </Button>
          <Button type="button" variant="ghost" disabled={pending} onClick={() => setEditing(false)}>
            {t.cancel}
          </Button>
        </div>
      </div>
    );
  }

  if (allocated.length === 0) {
    return (
      <div className="space-y-4">
        <EmptyState
          title={t.emptyTitle}
          description={canEdit && canHavePlan ? t.emptyHintEditable : canHavePlan ? undefined : t.notAvailable}
        />
        {canEdit && canHavePlan && (
          <div className="flex justify-center">
            <Button type="button" onClick={startEditing}>
              {t.tabTitle}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {summary.overdueCount > 0 && (
        <p className="text-sm font-medium text-destructive">
          {t.overdueSummary
            .replace("{count}", String(summary.overdueCount))
            .replace("{amount}", formatCurrency(summary.overdueAmount))}
        </p>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">#</TableHead>
            <TableHead>{t.dueDate}</TableHead>
            <TableHead className="text-end">{t.amount}</TableHead>
            <TableHead className="text-end">{t.paid}</TableHead>
            <TableHead className="text-end">{t.remaining}</TableHead>
            <TableHead>{t.status}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {allocated.map((installment, index) => (
            <TableRow key={installment.id}>
              <TableCell className="tabular-nums">{index + 1}</TableCell>
              <TableCell>{formatShortDate(installment.dueDate, locale)}</TableCell>
              <TableCell className="text-end tabular-nums">{formatCurrency(installment.amount)}</TableCell>
              <TableCell className="text-end tabular-nums">{formatCurrency(installment.paidAmount)}</TableCell>
              <TableCell className="text-end tabular-nums">{formatCurrency(installment.remaining)}</TableCell>
              <TableCell>
                <Badge variant={STATUS_VARIANT[installment.status]}>{statusLabel[installment.status]}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {canEdit && canHavePlan && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={startEditing} disabled={pending}>
            {t.edit}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              if (window.confirm(t.removePlanConfirm)) submit([], t.removed);
            }}
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            {t.removePlan}
          </Button>
        </div>
      )}
    </div>
  );
}
