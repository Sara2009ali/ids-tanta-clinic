import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { BRANCH_COOKIE, type BranchOption } from "@/lib/branches/schema";

export interface BranchRow {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  isDefault: boolean;
  isActive: boolean;
}

/** Every branch of the clinic (RLS scopes it), default first, then by name. */
export const listBranches = cache(async (): Promise<BranchRow[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("branches")
    .select("id, name, address, phone, is_default, is_active")
    .order("is_default", { ascending: false })
    .order("name");
  if (error) {
    console.error("listBranches failed", error);
    return [];
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    address: row.address,
    phone: row.phone,
    isDefault: row.is_default,
    isActive: row.is_active,
  }));
});

export interface BranchContext {
  /** Active branches, for pickers. */
  branches: BranchOption[];
  /** The branch the user is working in, or null for "all branches". Always null with one branch. */
  currentId: string | null;
  /** Where a new record goes when the user hasn't picked: the current branch, else the default. */
  defaultForNew: string | null;
}

/** The user's branch choice (cookie), checked against the clinic's active branches. */
export const getBranchContext = cache(async (): Promise<BranchContext> => {
  const [all, store] = await Promise.all([listBranches(), cookies()]);
  const branches = all.filter((b) => b.isActive).map((b) => ({ id: b.id, name: b.name, isDefault: b.isDefault }));
  const saved = store.get(BRANCH_COOKIE)?.value;
  const currentId = branches.length > 1 && saved && branches.some((b) => b.id === saved) ? saved : null;
  const defaultForNew = currentId ?? branches.find((b) => b.isDefault)?.id ?? branches[0]?.id ?? null;
  return { branches, currentId, defaultForNew };
});

/** Shorthand for queries: the branch to filter by, or null for no filter. */
export async function currentBranchId(): Promise<string | null> {
  return (await getBranchContext()).currentId;
}
