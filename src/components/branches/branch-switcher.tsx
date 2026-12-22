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
    // contain-layout: keeps the select's hidden (position: fixed) input in here, or the page scrolls sideways by a pixel in Arabic.
    <div className="w-40 min-w-0 contain-layout sm:w-48">
      <Select items={items} value={currentId ?? ALL} onValueChange={(v) => v && change(v)} disabled={pending}>
        <SelectTrigger className="h-9 w-full gap-1.5" aria-label={tx("Branch")}>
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
    </div>
  );
}
