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

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <BackLink href="/settings" ariaLabel={tx("Back to settings")} />
        <div>
          <h1 className={typography.pageTitle}>{tx("Branches")}</h1>
          <p className="text-sm text-muted-foreground">
            {tx("Appointments, chairs, invoices and doctors' hours belong to a branch. Patients, services, prices and staff are shared by all branches.")}
          </p>
        </div>
      </div>
      <BranchesManager branches={branches} />
    </div>
  );
}
