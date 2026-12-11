"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, KeyRound, Loader2, ShieldOff } from "lucide-react";
import { enableDoctorAccess, revokeDoctorAccess } from "@/lib/doctors/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/components/locale-provider";
import { useTx } from "@/components/locale-provider";

/**
 * "Enable access" doubles as "reset password" once access is already on —
 * enableDoctorAccess() always un-bans + issues a fresh password, so this
 * is the one action that covers both "grant access for the first time" and
 * "they forgot their password." No separate reset-password action needed.
 */
export function DoctorAccountPanel({
  doctorId,
  email,
  hasAccess,
}: {
  doctorId: string;
  email: string | null;
  hasAccess: boolean;
}) {
  const tx = useTx();
  const dict = useTranslation().doctors;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);

  function handleEnable() {
    startTransition(async () => {
      const result = await enableDoctorAccess(doctorId);
      if (result.error) {
        toast.error(result.error);
      } else {
        setTemporaryPassword(result.temporaryPassword ?? null);
        router.refresh();
      }
    });
  }

  function handleRevoke() {
    startTransition(async () => {
      const result = await revokeDoctorAccess(doctorId);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(tx("Access revoked"));
        router.refresh();
      }
    });
  }

  function handleCopyPassword() {
    if (!temporaryPassword) return;
    navigator.clipboard.writeText(temporaryPassword).then(
      () => toast.success(tx("Password copied")),
      () => toast.error(tx("Couldn't copy — select and copy it manually.")),
    );
  }

  return (
    <>
      <div className="space-y-3 rounded-xl border border-border p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">{tx("Application access")}</p>
            <p className="text-xs text-muted-foreground">{email ?? tx("No login email on file")}</p>
          </div>
          <Badge variant={hasAccess ? "secondary" : "outline"}>{hasAccess ? tx("Active access") : tx("No access")}</Badge>
        </div>
        <p className="text-xs text-muted-foreground">{dict.accountAccessNote}</p>
        <div className="flex flex-wrap gap-2">
          {hasAccess ? (
            <>
              <Button variant="outline" size="sm" disabled={pending} onClick={handleEnable}>
                {pending ? <Loader2 className="size-3.5 animate-spin" /> : <KeyRound className="size-3.5" />}
                {tx("Reset password")}
              </Button>
              <Button variant="outline" size="sm" disabled={pending} onClick={handleRevoke}>
                {pending ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldOff className="size-3.5" />}
                {tx("Revoke access")}
              </Button>
            </>
          ) : (
            <Button size="sm" disabled={pending} onClick={handleEnable}>
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : <KeyRound className="size-3.5" />}
              {tx("Enable access")}
            </Button>
          )}
        </div>
      </div>

      <Dialog open={!!temporaryPassword} onOpenChange={(open) => !open && setTemporaryPassword(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tx("Access enabled")}</DialogTitle>
            <DialogDescription>
              {tx("Share this temporary password with the doctor directly — it won't be shown again. They can change it after signing in.")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2">
            <code className="text-sm">{temporaryPassword}</code>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              onClick={handleCopyPassword}
              aria-label={tx("Copy password")}
            >
              <Copy className="size-3.5" />
            </Button>
          </div>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>
    </>
  );
}
