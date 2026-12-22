"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import { useBranches } from "@/components/branches/branch-provider";
import { useTx } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import { setCurrentBranch } from "@/lib/branches/actions";

/** Switches the app to this branch (as the top-bar picker does) and opens its dashboard. */
export function OpenBranchButton({ branchId, branchName }: { branchId: string; branchName: string }) {
  const tx = useTx();
  const router = useRouter();
  const { branches } = useBranches();
  const [pending, startTransition] = useTransition();

  // A closed branch can't be worked in, so there is nothing to open.
  if (!branches.some((branch) => branch.id === branchId)) return null;

  function open() {
    startTransition(async () => {
      const result = await setCurrentBranch(branchId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      router.push("/dashboard");
    });
  }

  return (
    <Button variant="outline" className="mt-auto w-full" onClick={open} disabled={pending} aria-label={tx("Open {name}", { name: branchName })}>
      {tx("Open branch")}
      <ArrowRight className="size-4 rtl:-scale-x-100" />
    </Button>
  );
}
