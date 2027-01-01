"use client";

import { FormField } from "@/components/ui/form-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTx } from "@/components/locale-provider";
import { useBranches } from "@/components/branches/branch-provider";
import { ALL_BRANCHES } from "@/lib/branches/staff-branch";

/** Branch choice for a new staff member or doctor. Nothing to choose in a one-branch clinic. */
export function StaffBranchField({ error, defaultBranchId }: { error?: string; defaultBranchId?: string }) {
  const tx = useTx();
  const { branches, multiBranch } = useBranches();
  if (!multiBranch) return null;
  const items: Record<string, string> = {
    ...Object.fromEntries(branches.map((b) => [b.id, b.name])),
    [ALL_BRANCHES]: tx("All branches"),
  };
  return (
    <FormField
      label={tx("Branch")}
      htmlFor="staff_branch"
      required
      description={tx("They'll only see this branch's patients, appointments and invoices.")}
      error={error}
    >
      <Select name="branch_id" items={items} defaultValue={defaultBranchId}>
        <SelectTrigger id="staff_branch" className="w-full" aria-invalid={!!error}>
          <SelectValue placeholder={tx("Choose a branch")} />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(items).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}
