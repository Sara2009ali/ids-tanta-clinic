"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { changeStaffBranch } from "@/lib/staff/actions";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTx } from "@/components/locale-provider";
import { useBranches } from "@/components/branches/branch-provider";
import { ALL_BRANCHES } from "@/lib/branches/staff-branch";

/** Moves one staff member to another branch from the roster. Takes effect on their next click, no new sign-in needed. */
export function StaffBranchSelect({ staffId, branchId }: { staffId: string; branchId: string | null }) {
  const tx = useTx();
  const router = useRouter();
  const { branches } = useBranches();
  const [pending, startTransition] = useTransition();
  const current = branchId ?? ALL_BRANCHES;
  const items: Record<string, string> = {
    [ALL_BRANCHES]: tx("All branches"),
    ...Object.fromEntries(branches.map((b) => [b.id, b.name])),
  };
  // A closed branch isn't in the list; don't show its bare id.
  if (!(current in items)) items[current] = tx("Closed branch");

  function change(value: string | null) {
    if (!value || value === current) return;
    startTransition(async () => {
      const result = await changeStaffBranch(staffId, value);
      if (result.error) toast.error(result.error);
      else {
        toast.success(tx("Branch updated"));
        router.refresh();
      }
    });
  }

  return (
    <Select items={items} value={current} onValueChange={change} disabled={pending}>
      <SelectTrigger size="sm" aria-label={tx("Change branch")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(items).map(([value, label]) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
