"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Undo2 } from "lucide-react";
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
import { voidPayment } from "@/lib/billing/actions";
import { formatCurrency } from "@/lib/billing/format";
import { type Payment } from "@/types/domain";
import { EmptyState } from "@/components/ui/empty-state";
import { EnumLabel } from "@/components/enum-label";
import { useTx } from "@/components/locale-provider";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";
import { royalFrame } from "@/lib/interactive-styles";

function formatTimestamp(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(intlLocale(locale), {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PaymentsHistory({
  invoiceId,
  payments,
  canEdit,
}: {
  invoiceId: string;
  payments: Payment[];
  canEdit: boolean;
}) {
  const tx = useTx();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [voidingId, setVoidingId] = useState<string | null>(null);

  function handleVoid(paymentId: string) {
    startTransition(async () => {
      const result = await voidPayment(paymentId, invoiceId);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(tx("Payment voided"));
        setVoidingId(null);
        router.refresh();
      }
    });
  }

  if (payments.length === 0) {
    return (
      <EmptyState title={tx("No payments recorded yet.")} />
    );
  }

  return (
    <>
      <div className={royalFrame}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tx("Type")}</TableHead>
              <TableHead>{tx("Method")}</TableHead>
              <TableHead>{tx("Reference")}</TableHead>
              <TableHead className="text-right">{tx("Amount")}</TableHead>
              <TableHead>{tx("Date")}</TableHead>
              {canEdit && <TableHead className="text-end">{tx("Actions")}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell>
                  <Badge variant={payment.type === "refund" ? "destructive" : "secondary"}>
                    <EnumLabel kind="paymentType" value={payment.type} />
                  </Badge>
                </TableCell>
                <TableCell><EnumLabel kind="paymentMethod" value={payment.method} /></TableCell>
                <TableCell className="text-muted-foreground">{payment.reference || "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{formatCurrency(Number(payment.amount))}</TableCell>
                <TableCell className="text-muted-foreground">{formatTimestamp(payment.paid_at, tx.locale)}</TableCell>
                {canEdit && (
                  <TableCell className="text-end">
                    {payment.type === "payment" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        onClick={() => setVoidingId(payment.id)}
                      >
                        <Undo2 className="size-3.5" />
                        {tx("Void")}
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={!!voidingId} onOpenChange={(open) => !open && setVoidingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tx("Void this payment?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {tx("This corrects a mistaken entry — the payment is removed from the invoice's totals entirely. If money genuinely needs to go back to the patient, use Refund instead.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{tx("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={() => voidingId && handleVoid(voidingId)}
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              {tx("Void payment")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
