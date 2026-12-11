"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, XCircle } from "lucide-react";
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
import { cancelPurchaseOrder } from "@/lib/inventory/actions";
import type { PurchaseOrderStatus } from "@/types/domain";
import { useTx } from "@/components/locale-provider";

const CANCEL_INELIGIBLE = new Set<PurchaseOrderStatus>(["received", "cancelled"]);

export function PurchaseOrderDetailActions({
  purchaseOrderId,
  status,
}: {
  purchaseOrderId: string;
  status: PurchaseOrderStatus;
}) {
  const tx = useTx();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (CANCEL_INELIGIBLE.has(status)) return null;

  function handleCancel() {
    startTransition(async () => {
      const result = await cancelPurchaseOrder(purchaseOrderId);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(tx("Purchase order cancelled"));
        setConfirmOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <>
      <Button variant="outline" onClick={() => setConfirmOpen(true)}>
        <XCircle className="size-4" />
        {tx("Cancel Order")}
      </Button>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tx("Cancel this purchase order?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {tx("This marks the order cancelled. Any stock already received stays in inventory — this can't be undone from this UI.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{tx("Keep it")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={pending} onClick={handleCancel}>
              {pending && <Loader2 className="size-3.5 animate-spin" />}
              {tx("Cancel order")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
