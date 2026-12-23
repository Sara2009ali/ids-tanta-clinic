"use client";

import { toast } from "sonner";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTx } from "@/components/locale-provider";

/** Shows a new temporary password once, for the manager to hand over. */
export function TemporaryPasswordDialog({
  password,
  title,
  description,
  onClose,
}: {
  password: string | null;
  title: string;
  description: string;
  onClose: () => void;
}) {
  const tx = useTx();

  function copy() {
    if (!password) return;
    navigator.clipboard.writeText(password).then(
      () => toast.success(tx("Password copied")),
      () => toast.error(tx("Couldn't copy — select and copy it manually.")),
    );
  }

  return (
    <Dialog open={!!password} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2" dir="ltr">
          <code className="text-sm">{password}</code>
          <Button type="button" size="icon-sm" variant="ghost" onClick={copy} aria-label={tx("Copy password")}>
            <Copy className="size-3.5" />
          </Button>
        </div>
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  );
}
