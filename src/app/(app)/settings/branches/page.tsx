import { redirect } from "next/navigation";
import { BackLink } from "@/components/layout/back-link";
import { BranchesManager } from "@/components/branches/branches-manager";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { listBranches } from "@/lib/branches/queries";
import { getTx } from "@/lib/i18n/server";
import { typography } from "@/lib/typography";

export default async function BranchesSettingsPage() {
  await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
  const [tx, branches] = await Promise.all([getTx(), listBranches()]);
  // With one branch there is nothing to manage here, only a second one to open.
  if (branches.length === 1) redirect("/settings/branches/new");

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <BackLink href="/settings" ariaLabel={tx("Back to settings")} />
        <div>
          <h1 className={typography.pageTitle}>{tx("Branches")}</h1>
          <p className="text-sm text-muted-foreground">
            {tx("Each branch has its own appointments, chairs, invoices and staff. Services, prices and stock are shared.")}
          </p>
        </div>
      </div>
      <BranchesManager branches={branches} />
    </div>
  );
}
