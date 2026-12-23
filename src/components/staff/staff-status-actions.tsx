"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, KeyRound, Power, PowerOff } from "lucide-react";
import { setStaffActive, resetStaffPassword } from "@/lib/staff/actions";
import { Button } from "@/components/ui/button";
import { TemporaryPasswordDialog } from "@/components/ui/temporary-password-dialog";
import { useTranslation } from "@/components/locale-provider";
import type { StaffInvitationStatus } from "@/lib/staff/schema";

/** Same "direct action, no confirm dialog" weight as DoctorStatusActions — deactivating is reversible here too. */
export function StaffStatusActions({
  staffId,
  isActive,
  status,
  isSelf,
}: {
  staffId: string;
  isActive: boolean;
  status: StaffInvitationStatus;
  isSelf: boolean;
}) {
  const dict = useTranslation().staff;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);

  function handleToggle() {
    startTransition(async () => {
      const result = await setStaffActive(staffId, !isActive);
      if (result.error) {
        toast.error(result.error);
      } else {
        router.refresh();
      }
    });
  }

  function handleReset() {
    startTransition(async () => {
      const result = await resetStaffPassword(staffId);
      if (result.error) {
        toast.error(result.error);
      } else {
        setTemporaryPassword(result.temporaryPassword ?? null);
        router.refresh();
      }
    });
  }

  return (
    <div className="flex justify-end gap-2">
      {status !== "inactive" && !isSelf && (
        <Button variant="outline" size="sm" disabled={pending} onClick={handleReset}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
          {dict.resetPassword}
        </Button>
      )}
      <Button variant="outline" size="sm" disabled={pending} onClick={handleToggle}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : isActive ? (
          <PowerOff className="size-4" />
        ) : (
          <Power className="size-4" />
        )}
        {isActive ? dict.deactivate : dict.reactivate}
      </Button>
      <TemporaryPasswordDialog
        password={temporaryPassword}
        title={dict.form.passwordTitle}
        description={dict.form.passwordDescription}
        onClose={() => setTemporaryPassword(null)}
      />
    </div>
  );
}
