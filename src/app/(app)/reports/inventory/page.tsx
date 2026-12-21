import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarClock, Package, Warehouse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BackLink } from "@/components/layout/back-link";
import { StatCard } from "@/components/dashboard/stat-card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency } from "@/lib/billing/format";
import { getExpiringSoonItems, getInventoryStockValueSummary, getLowStockProducts } from "@/lib/inventory/queries";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { EmptyState } from "@/components/ui/empty-state";
import { typography } from "@/lib/typography";
import { cn } from "@/lib/utils";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";

function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale));
}

/**
 * A thin Reports lens over Inventory's own numbers — every figure here is
 * getInventoryStockValueSummary()/getLowStockProducts()/getExpiringSoonItems()
 * called directly, not reimplemented, matching the exact "no duplicated
 * reporting logic" relationship Reports already has with Billing/
 * Compensation/Appointments. Same compound-permission gate every other
 * Reports sub-route uses: reports.view alone is never sufficient.
 */
export default async function InventoryReportPage() {
  const tx = await getTx();
  await requirePermission([PERMISSIONS.REPORTS_VIEW, PERMISSIONS.INVENTORY_VIEW]);

  const [lowStock, expiringSoon, stockValueSummary] = await Promise.all([
    getLowStockProducts(),
    getExpiringSoonItems(30),
    getInventoryStockValueSummary(),
  ]);
  const summary = {
    ...stockValueSummary,
    lowStockCount: lowStock.length,
    expiringSoonCount: expiringSoon.length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <BackLink href="/reports" label={tx("Reports")} />
          <h1 className={cn("mt-1", typography.pageTitle)}>{tx("Inventory")}</h1>
          <p className="text-sm text-muted-foreground">{tx("Stock value, low stock, and expiring items.")}</p>
        </div>
        <Button variant="outline" render={<Link href="/inventory" />}>
          {tx("Open Inventory")}
          <ArrowRight className="size-4 rtl:rotate-180" />
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={tx("Active Products")} value={summary.activeProductCount} icon={Package} />
        <StatCard label={tx("Low Stock")} value={summary.lowStockCount} icon={AlertTriangle} />
        <StatCard label={tx("Expiring Soon")} value={summary.expiringSoonCount} icon={CalendarClock} />
        <StatCard label={tx("Estimated Stock Value")} value={formatCurrency(summary.estimatedStockValue)} icon={Warehouse} />
      </div>

      <div>
        <h2 className="mb-2 text-sm font-medium">{tx("Low stock")}</h2>
        {lowStock.length === 0 ? (
          <EmptyState title={tx("Nothing is running low right now.")} />
        ) : (
          <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("Product")}</TableHead>
                  <TableHead className="text-right">{tx("Stock")}</TableHead>
                  <TableHead className="text-right">{tx("Threshold")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lowStock.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <Link href={`/inventory/products/${product.id}`} className="hover:underline">
                        {product.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {product.stock_level} {product.unit}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {product.reorder_threshold} {product.unit}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-2 text-sm font-medium">{tx("Expiring within 30 days")}</h2>
        {expiringSoon.length === 0 ? (
          <EmptyState title={tx("Nothing is expiring soon.")} />
        ) : (
          <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("Product")}</TableHead>
                  <TableHead className="text-right">{tx("Remaining")}</TableHead>
                  <TableHead>{tx("Expires")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expiringSoon.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Link href={`/inventory/products/${item.product_id}`} className="hover:underline">
                        {item.product_name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{item.quantity_remaining}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(item.expiration_date, tx.locale)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
