import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BackLink } from "@/components/layout/back-link";
import { SuppliersManager } from "@/components/inventory/suppliers-manager";
import { getCurrentPermissions, requirePermission } from "@/lib/authz/session";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import { listSuppliersForManagement } from "@/lib/inventory/queries";
import { typography } from "@/lib/typography";
import { getTx } from "@/lib/i18n/server";

export default async function InventorySuppliersPage() {
  const tx = await getTx();
  await requirePermission(PERMISSIONS.INVENTORY_VIEW);
  const permissions = await getCurrentPermissions();
  const canManage = hasPermission(permissions, PERMISSIONS.INVENTORY_MANAGE);

  const suppliers = await listSuppliersForManagement();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <BackLink href="/inventory" ariaLabel={tx("Back to inventory")} />
        <div>
          <h1 className={typography.pageTitle}>{tx("Suppliers")}</h1>
          <p className="text-sm text-muted-foreground">{tx("Who the clinic orders products from.")}</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("All suppliers")}</CardTitle>
        </CardHeader>
        <CardContent>
          <SuppliersManager suppliers={suppliers} canManage={canManage} />
        </CardContent>
      </Card>
    </div>
  );
}
