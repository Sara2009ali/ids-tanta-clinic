"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useEnumLabels } from "@/components/enum-label";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { refundPayment } from "@/lib/billing/actions";
import { formatCurrency } from "@/lib/billing/format";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/types/domain";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EnumLabel } from "@/components/enum-label";
import { useTx } from "@/components/locale-provider";

const METHOD_OPTIONS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

export function RefundPaymentDialog({
  invoiceId,
  paidAmount,
  open,
  onOpenChange,
}: {
  invoiceId: string;
  paidAmount: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const tx = useTx();
  const router = useRouter();
  const enumLabelMaps = useEnumLabels();
  const [pending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [method, setMethod] = useState<PaymentMethod>("cash");

  function handleSubmit(formData: FormData) {
    formData.set("method", method);
    startTransition(async () => {
      const result = await refundPayment(invoiceId, formData);
      if (result.error) {
        toast.error(result.error);
        setFieldErrors(result.fieldErrors ?? {});
      } else {
        toast.success(tx("Refund recorded"));
        setFieldErrors({});
        onOpenChange(false);
        router.refresh();
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{tx("Issue Refund")}</DialogTitle>
          <DialogDescription>
            {tx("Up to")}{" "}{formatCurrency(paidAmount)} {tx("already paid can be refunded. This is recorded as its own transaction, separate from the original payment.")}
          </DialogDescription>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="refund-amount">{tx("Amount *")}</Label>
            <Input id="refund-amount" name="amount" type="number" min={0.01} max={paidAmount} step={0.01} required />
            <FieldError message={fieldErrors.amount} />
          </div>

          <div className="space-y-2">
            <Label>{tx("Method *")}</Label>
            <Select
              items={Object.fromEntries(METHOD_OPTIONS.map((v) => [v, enumLabelMaps.paymentMethod[v]]))}
              value={method}
              onValueChange={(value) => setMethod(value as PaymentMethod)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METHOD_OPTIONS.map((value) => (
                  <SelectItem key={value} value={value}>
                    <EnumLabel kind="paymentMethod" value={value} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="refund-reference">{tx("Reference")}</Label>
            <Input id="refund-reference" name="reference" placeholder={tx("Receipt / transaction #")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="refund-notes">{tx("Reason *")}</Label>
            <Textarea id="refund-notes" name="notes" required />
            <FieldError message={fieldErrors.notes} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
              {tx("Cancel")}
            </Button>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {tx("Issue refund")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
