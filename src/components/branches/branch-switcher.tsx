"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { GitBranch } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTx } from "@/components/locale-provider";
import { setCurrentBranch } from "@/lib/branches/actions";
import { useBranches } from "@/components/branches/branch-provider";

const ALL = "__all__";

/** Top-bar branch picker. Only rendered when the clinic has more than one active branch. */
export function BranchSwitcher() {
  const tx = useTx();
  const { branches, currentId, multiBranch } = useBranches();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const items: Record<string, string> = { [ALL]: tx("All branches"), ...Object.fromEntries(branches.map((b) => [b.id, b.name])) };

  function change(value: string) {
    startTransition(async () => {
      const result = await setCurrentBranch(value === ALL ? null : value);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  if (!multiBranch) return null;
  return (
    <Select items={items} value={currentId ?? ALL} onValueChange={(v) => v && change(v)} disabled={pending}>
      <SelectTrigger className="h-9 w-40 gap-1.5 sm:w-48" aria-label={tx("Branch")}>
        <GitBranch className="size-4 shrink-0 text-muted-foreground" />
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
