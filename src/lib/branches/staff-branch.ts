/** Form value for "works in every branch". */
export const ALL_BRANCHES = "all";

export type StaffBranchDecision = { ok: true; branchId: string | null } | { ok: false };

/**
 * Which branch a staff member gets (staff_profiles.branch_id, null = every
 * branch). Admins always get every branch. With one branch nobody is asked
 * and staff are tied to it, so opening a second branch later doesn't show
 * it to them by accident. With several, the manager must choose: a missing
 * or unknown value is refused, never read as "every branch".
 */
export function decideStaffBranch(role: string, requested: string | undefined, branchIds: readonly string[]): StaffBranchDecision {
  if (role === "admin") return { ok: true, branchId: null };
  if (requested === ALL_BRANCHES) return { ok: true, branchId: null };
  if (requested) return branchIds.includes(requested) ? { ok: true, branchId: requested } : { ok: false };
  return branchIds.length === 1 ? { ok: true, branchId: branchIds[0] } : { ok: false };
}
