"use client";

import { createContext, useContext } from "react";
import type { BranchOption } from "@/lib/branches/schema";

export interface BranchContextValue {
  /** Active branches. One entry = a single-branch clinic: hide every branch control. */
  branches: BranchOption[];
  /** Branch being worked in, or null for all branches. */
  currentId: string | null;
  /** Preselected branch for new records. */
  defaultForNew: string | null;
}

const BranchContext = createContext<BranchContextValue>({ branches: [], currentId: null, defaultForNew: null });

/** Set once in the app layout from getBranchContext(); refreshed when the user switches branch. */
export function BranchProvider({ value, children }: { value: BranchContextValue; children: React.ReactNode }) {
  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export function useBranches(): BranchContextValue & { multiBranch: boolean } {
  const value = useContext(BranchContext);
  return { ...value, multiBranch: value.branches.length > 1 };
}
