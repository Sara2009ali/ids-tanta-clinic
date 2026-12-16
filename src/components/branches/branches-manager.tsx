"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, MapPin, Phone, Plus, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTx } from "@/components/locale-provider";
import { createBranch, makeDefaultBranch, setBranchActive, updateBranch, type BranchActionState } from "@/lib/branches/actions";
import type { BranchRow } from "@/lib/branches/queries";

export function BranchesManager({ branches }: { branches: BranchRow[] }) {
  const tx = useTx();
  const router = useRouter();
  const [editing, setEditing] = useState<BranchRow | "new" | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function run(id: string, action: () => Promise<BranchActionState>, success: string) {
    setPendingId(id);
    startTransition(async () => {
      const result = await action();
      setPendingId(null);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(success);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <Button onClick={() => setEditing("new")}>
        <Plus className="size-4" />
        {tx("Add branch")}
      </Button>

      <div className="grid gap-3 md:grid-cols-2">
        {branches.map((branch) => (
          <Card key={branch.id} className={branch.isActive ? undefined : "opacity-70"}>
            <CardContent className="space-y-3 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{branch.name}</span>
                {branch.isDefault && (
                  <Badge variant="outline" className="gap-1">
                    <Star className="size-3" />
                    {tx("Default")}
                  </Badge>
                )}
                {!branch.isActive && <Badge variant="outline">{tx("Closed")}</Badge>}
              </div>
              <div className="space-y-1 text-sm text-muted-foreground">
                {branch.address && (
                  <p className="flex items-center gap-1.5">
                    <MapPin className="size-3.5" />
                    {branch.address}
                  </p>
                )}
                {branch.phone && (
                  <p className="flex items-center gap-1.5" dir="ltr">
                    <Phone className="size-3.5" />
                    {branch.phone}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditing(branch)}>
                  {tx("Edit")}
                </Button>
                {!branch.isDefault && branch.isActive && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pendingId === branch.id}
                    onClick={() => run(branch.id, () => makeDefaultBranch(branch.id), tx("Default branch changed"))}
                  >
                    {tx("Make default")}
                  </Button>
                )}
                {!branch.isDefault && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pendingId === branch.id}
                    onClick={() =>
                      run(
                        branch.id,
                        () => setBranchActive(branch.id, !branch.isActive),
                        branch.isActive ? tx("Branch closed") : tx("Branch reopened"),
                      )
                    }
                  >
                    {pendingId === branch.id && <Loader2 className="size-4 animate-spin" />}
                    {branch.isActive ? tx("Close branch") : tx("Reopen branch")}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        {tx("The default branch is where records go when no branch is chosen. Closing a branch keeps its history; it just stops appearing in lists.")}
      </p>

      {editing && <BranchDialog branch={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function BranchDialog({ branch, onClose }: { branch: BranchRow | null; onClose: () => void }) {
  const tx = useTx();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function submit(formData: FormData) {
    startTransition(async () => {
      const result = branch ? await updateBranch(branch.id, formData) : await createBranch(formData);
      if (result.error) {
        toast.error(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }
      toast.success(branch ? tx("Branch saved") : tx("Branch added"));
      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{branch ? tx("Edit branch") : tx("Add branch")}</DialogTitle>
        </DialogHeader>
        <form action={submit} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="branch-name">{tx("Branch name")}</Label>
            <Input id="branch-name" name="name" defaultValue={branch?.name} maxLength={80} required />
            {fieldErrors.name && <p className="text-sm text-destructive">{fieldErrors.name}</p>}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="branch-address">{tx("Address")}</Label>
            <Input id="branch-address" name="address" defaultValue={branch?.address ?? ""} maxLength={300} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="branch-phone">{tx("Phone")}</Label>
            <Input id="branch-phone" name="phone" dir="ltr" defaultValue={branch?.phone ?? ""} maxLength={40} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {tx("Cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {tx("Save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
