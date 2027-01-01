"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useTranslation, useTx } from "@/components/locale-provider";
import { StaffBranchSelect } from "@/components/staff/staff-branch-select";
import { StaffFormSheet } from "@/components/staff/staff-form-sheet";
import { createBranch, setCurrentBranch, updateBranch } from "@/lib/branches/actions";
import type { BranchRow } from "@/lib/branches/queries";
import { cn } from "@/lib/utils";
import type { StaffRole } from "@/types/domain";

export interface FlowStaff {
  id: string;
  name: string;
  role: StaffRole;
  branchId: string | null;
}

/**
 * Opening a branch in three steps. `onlyBranch` is set while the clinic has
 * just one: that is the moment its first place needs a name of its own.
 */
export function AddBranchFlow({ onlyBranch, staff }: { onlyBranch: BranchRow | null; staff: FlowStaff[] }) {
  const tx = useTx();
  const [created, setCreated] = useState<{ id: string; name: string } | null>(null);
  const [staffDone, setStaffDone] = useState(false);
  const step = !created ? 0 : !staffDone ? 1 : 2;
  const steps = [tx("The branch"), tx("Who works there"), tx("Ready")];

  return (
    <div className="space-y-5">
      <ol className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        {steps.map((label, index) => (
          <li
            key={label}
            aria-current={index === step ? "step" : undefined}
            className={cn("flex items-center gap-2", index === step ? "font-medium text-foreground" : "text-muted-foreground")}
          >
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full border text-xs tabular-nums",
                index <= step && "border-primary bg-primary text-primary-foreground",
              )}
            >
              {index < step ? <Check className="size-3.5" /> : index + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>

      <Card>
        <CardContent>
          {!created ? (
            <BranchStep onlyBranch={onlyBranch} onCreated={setCreated} />
          ) : !staffDone ? (
            <StaffStep branch={created} staff={staff} onDone={() => setStaffDone(true)} />
          ) : (
            <ReadyStep branch={created} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function BranchStep({ onlyBranch, onCreated }: { onlyBranch: BranchRow | null; onCreated: (branch: { id: string; name: string }) => void }) {
  const tx = useTx();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const currentName = String(form.get("current_name") ?? "").trim();
    setErrors({});
    startTransition(async () => {
      if (onlyBranch && currentName !== onlyBranch.name) {
        const current = new FormData();
        current.set("name", currentName);
        current.set("address", onlyBranch.address ?? "");
        current.set("phone", onlyBranch.phone ?? "");
        const renamed = await updateBranch(onlyBranch.id, current);
        if (renamed.error) {
          setErrors({ current_name: renamed.fieldErrors?.name ?? renamed.error });
          return;
        }
      }
      const result = await createBranch(form);
      if (result.error || !result.branchId) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
        return;
      }
      onCreated({ id: result.branchId, name: String(form.get("name")).trim() });
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <FormField label={tx("New branch name")} htmlFor="branch-name" required description={tx("For example, the area it's in.")} error={errors.name}>
        <Input id="branch-name" name="name" maxLength={80} required autoFocus aria-invalid={!!errors.name} />
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label={tx("Address")} htmlFor="branch-address" error={errors.address}>
          <Input id="branch-address" name="address" maxLength={300} />
        </FormField>
        <FormField label={tx("Phone")} htmlFor="branch-phone" error={errors.phone}>
          <Input id="branch-phone" name="phone" dir="ltr" maxLength={40} />
        </FormField>
      </div>
      {onlyBranch && (
        <FormField
          label={tx("Name of the place you work in now")}
          htmlFor="current-name"
          required
          description={tx("So you can tell the two apart. Everything you've recorded so far stays in it.")}
          error={errors.current_name}
        >
          <Input id="current-name" name="current_name" defaultValue={onlyBranch.name} maxLength={80} required aria-invalid={!!errors.current_name} />
        </FormField>
      )}
      <Button type="submit" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />}
        {tx("Create the branch")}
      </Button>
    </form>
  );
}

function StaffStep({ branch, staff, onDone }: { branch: { id: string; name: string }; staff: FlowStaff[]; onDone: () => void }) {
  const tx = useTx();
  const { roles } = useTranslation().staff;

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        {tx("Choose where each person works. They only see that branch's patients, appointments and invoices. Managers see every branch.")}
      </p>
      {staff.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {staff.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{member.name}</p>
                <p className="text-xs text-muted-foreground">{roles[member.role]}</p>
              </div>
              <StaffBranchSelect staffId={member.id} branchId={member.branchId} />
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-2">
        <p className="text-sm font-medium">{tx("Someone new in {name}?", { name: branch.name })}</p>
        <StaffFormSheet defaultBranchId={branch.id} />
        <p className="text-xs text-muted-foreground">{tx("You can add more people later from Staff, and doctors from Doctors.")}</p>
      </div>
      <Button onClick={onDone}>{tx("Continue")}</Button>
    </div>
  );
}

function ReadyStep({ branch }: { branch: { id: string; name: string } }) {
  const tx = useTx();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function addChairs() {
    startTransition(async () => {
      const result = await setCurrentBranch(branch.id);
      if (result.error) toast.error(result.error);
      else router.push("/appointments/chairs");
    });
  }

  return (
    <div className="space-y-5">
      <h2 className="font-heading text-xl font-medium">{tx("{name} is open", { name: branch.name })}</h2>
      <ul className="list-disc space-y-2 ps-5 text-sm text-muted-foreground">
        <li>{tx("The branch has no account of its own. Each person signs in on the same page with their own email.")}</li>
        <li>{tx("You'll find a branch picker at the top of the screen: one branch, or all of them together.")}</li>
        <li>{tx("Add the branch's chairs so you can book appointments in it.")}</li>
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button onClick={addChairs} disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          {tx("Add its chairs")}
        </Button>
        <Button variant="outline" onClick={() => router.push("/settings/branches")}>
          {tx("See all branches")}
        </Button>
      </div>
    </div>
  );
}
