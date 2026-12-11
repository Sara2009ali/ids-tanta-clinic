"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, CreditCard, Loader2, Pencil, ReceiptText, Trash2, Undo2 } from "lucide-react";

import { cancelInvoice, deleteInvoice, issueInvoice } from "@/lib/billing/actions";
import { canCancelInvoice, canRecordPayment, canRefundPayment } from "@/lib/billing/calculations";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import type { InvoiceDetail } from "@/lib/billing/queries";

import { Button } from "@/components/ui/button";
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
import { InvoiceFormSheet } from "@/components/billing/invoice-form-sheet";
import { RecordPaymentDialog } from "@/components/billing/record-payment-dialog";
import { RefundPaymentDialog } from "@/components/billing/refund-payment-dialog";
import type { VisitType } from "@/types/domain";
import { useTx } from "@/components/locale-provider";

export function InvoiceDetailActions({
  invoice,
  permissions,
  visitTypes,
}: {
  invoice: InvoiceDetail;
  permissions: string[];
  visitTypes: VisitType[];
}) {
  const tx = useTx();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editOpen, setEditOpen] = useState(false);
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const canEdit = hasPermission(permissions, PERMISSIONS.BILLING_EDIT);
  if (!canEdit) return null;

  const status = invoice.status;
  const paidAmount = Number(invoice.paid_amount);
  const balanceDue = Number(invoice.balance_due);
  const isDraft = status === "draft";
  const canRecord = canRecordPayment(status);
  const canRefund = canRefundPayment(status) && paidAmount > 0;
  const canCancel = canCancelInvoice(status, paidAmount);
  const canDelete = paidAmount <= 0;

  function handleIssue() {
    startTransition(async () => {
      const result = await issueInvoice(invoice.id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(tx("Invoice issued"));
        router.refresh();
      }
    });
  }

  function handleCancel() {
    startTransition(async () => {
      const result = await cancelInvoice(invoice.id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(tx("Invoice cancelled"));
        setCancelOpen(false);
        router.refresh();
      }
    });
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteInvoice(invoice.id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(tx("Invoice deleted"));
        router.push("/billing/invoices");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {isDraft && (
        <Button variant="outline" disabled={pending} onClick={() => setEditOpen(true)}>
          <Pencil className="size-4" />
          {tx("Edit")}
        </Button>
      )}

      {isDraft && (
        <Button disabled={pending} onClick={handleIssue}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <ReceiptText className="size-4" />}
          {tx("Issue")}
        </Button>
      )}

      {canRecord && (
        <Button onClick={() => setRecordPaymentOpen(true)}>
          <CreditCard className="size-4" />
          {tx("Record Payment")}
        </Button>
      )}

      {canRefund && (
        <Button variant="outline" onClick={() => setRefundOpen(true)}>
          <Undo2 className="size-4" />
          {tx("Refund")}
        </Button>
      )}

      {(canCancel || canDelete) && (
        // Visually separated from the routine actions above — cancelling and
        // deleting are rare and consequential, and shouldn't compete for
        // attention the same way Edit/Issue/Record Payment do. Same
        // separation pattern as PatientHeaderActions' destructive action and
        // the Treatment Plan detail page's billing action.
        <div className="ms-1 flex items-center gap-2 border-s border-border ps-2">
          {canCancel && (
            <Button variant="outline" disabled={pending} onClick={() => setCancelOpen(true)}>
              <Ban className="size-4" />
              {tx("Cancel")}
            </Button>
          )}

          {canDelete && (
            <Button variant="destructive" disabled={pending} onClick={() => setDeleteOpen(true)}>
              <Trash2 className="size-4" />
              {tx("Delete")}
            </Button>
          )}
        </div>
      )}

      {isDraft && (
        <InvoiceFormSheet invoice={invoice} visitTypes={visitTypes} open={editOpen} onOpenChange={setEditOpen} />
      )}

      {canRecord && (
        <RecordPaymentDialog
          invoiceId={invoice.id}
          balanceDue={balanceDue}
          open={recordPaymentOpen}
          onOpenChange={setRecordPaymentOpen}
        />
      )}

      {canRefund && (
        <RefundPaymentDialog
          invoiceId={invoice.id}
          paidAmount={paidAmount}
          open={refundOpen}
          onOpenChange={setRefundOpen}
        />
      )}

      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tx("Cancel invoice")}{" "}{invoice.invoice_number}?</AlertDialogTitle>
            <AlertDialogDescription>
              {tx("The invoice becomes a cancelled, read-only record. This can't be undone from here.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{tx("Keep it")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={pending} onClick={handleCancel}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {tx("Cancel invoice")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {canDelete && (
        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{tx("Delete invoice")}{" "}{invoice.invoice_number}?</AlertDialogTitle>
              <AlertDialogDescription>
                {tx("This removes the invoice from all lists. This can be undone by a database admin, but not from this UI.")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>{tx("Cancel")}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" disabled={pending} onClick={handleDelete}>
                {pending && <Loader2 className="size-4 animate-spin" />}
                {tx("Delete invoice")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
