import { AddBranchFlow } from "@/components/branches/add-branch-flow";
import { BackLink } from "@/components/layout/back-link";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { listBranches } from "@/lib/branches/queries";
import { getTx } from "@/lib/i18n/server";
import { listStaffForManagement } from "@/lib/staff/queries";
import { typography } from "@/lib/typography";

/** Opening another branch, step by step: the branch, its staff, then what changes. */
export default async function NewBranchPage() {
  await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
  const [tx, branches, staff] = await Promise.all([getTx(), listBranches(), listStaffForManagement()]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <BackLink href={branches.length > 1 ? "/settings/branches" : "/settings/clinic"} ariaLabel={tx("Back to settings")} />
        <h1 className={typography.pageTitle}>{tx("Open a new branch")}</h1>
      </div>
      <AddBranchFlow
        onlyBranch={branches.length === 1 ? branches[0] : null}
        staff={staff
          .filter((member) => member.is_active && member.role !== "admin" && member.role !== "super_admin")
          .map((member) => ({ id: member.id, name: member.full_name, role: member.role, branchId: member.branch_id }))}
      />
    </div>
  );
}
