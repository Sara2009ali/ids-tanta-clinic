import { BackLink } from "@/components/layout/back-link";
import { MovementsTable } from "@/components/inventory/movements-table";
import { AdjustmentFormSheet } from "@/components/inventory/adjustment-form-sheet";
import { ConsumptionFormSheet } from "@/components/inventory/consumption-form-sheet";
import { getInventoryMovements, listProducts } from "@/lib/inventory/queries";
import { getCurrentPermissions, requirePermission } from "@/lib/authz/session";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import { typography } from "@/lib/typography";
import { getTx } from "@/lib/i18n/server";

const MOVEMENTS_PAGE_LIMIT = 100;

export default async function InventoryMovementsPage() {
  const tx = await getTx();
  await requirePermission(PERMISSIONS.INVENTORY_VIEW);
  const permissions = await getCurrentPermissions();
  const canManage = hasPermission(permissions, PERMISSIONS.INVENTORY_MANAGE);
  const canLogConsumption = hasPermission(permissions, PERMISSIONS.CLINICAL_EDIT);

  const [movements, products] = await Promise.all([getInventoryMovements(MOVEMENTS_PAGE_LIMIT), listProducts()]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BackLink href="/inventory" ariaLabel={tx("Back to inventory")} />
          <div>
            <h1 className={typography.pageTitle}>{tx("Movements")}</h1>
            <p className="text-sm text-muted-foreground">{tx("Every stock change, clinic-wide.")}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canLogConsumption && <ConsumptionFormSheet products={products} />}
          {canManage && <AdjustmentFormSheet products={products} />}
        </div>
      </div>

      <MovementsTable movements={movements} />
    </div>
  );
}
