import Link from "next/link";
import { Suspense } from "react";
import { CalendarClock, PackageCheck } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { KhatamStar } from "@/components/brand/ornament";
import { TreasuryBand } from "@/components/billing/treasury-band";
import { MovementsTable } from "@/components/inventory/movements-table";
import {
  getExpiringSoonItems,
  getInventoryMovements,
  getInventoryStockValueSummary,
  getLowStockProducts,
} from "@/lib/inventory/queries";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { royalFrame } from "@/lib/interactive-styles";
import { cn } from "@/lib/utils";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";

function formatExpirationDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale));
}

/** True when the date falls within the next `days` days (or has already passed). */
function expiresWithinDays(iso: string, days: number): boolean {
  return new Date(iso).getTime() <= Date.now() + days * 86_400_000;
}

/**
 * KPIs + the two "needs attention" cards share `lowStock`/`expiringSoon`
 * (that's the whole point of the dedup fix above this component), so they
 * stay one Suspense boundary/fetch. Recent Movements queries a completely
 * separate table and gets its own boundary so it can stream independently.
 */
async function InventoryOverviewSection() {
  const tx = await getTx();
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
    <>
      <TreasuryBand
        primary={{ label: tx("Estimated Stock Value"), value: summary.estimatedStockValue, decimals: 2 }}
        metrics={[
          { label: tx("Active Products"), value: summary.activeProductCount, href: "/inventory/products" },
          {
            label: tx("Low Stock"),
            value: summary.lowStockCount,
            href: "/inventory/products?lowStock=1",
            gold: summary.lowStockCount > 0,
          },
          { label: tx("Expiring Soon"), value: summary.expiringSoonCount, gold: summary.expiringSoonCount > 0 },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <SectionLabel>{tx("Low stock")}</SectionLabel>
          {lowStock.length > 0 ? (
            <ol className={cn(royalFrame, "divide-y divide-border")}>
              {lowStock.slice(0, 10).map((product, index) => {
                const share = product.reorder_threshold > 0 ? Math.min(1, product.stock_level / product.reorder_threshold) : 0;
                return (
                  <li key={product.id} className="royal-rise" style={{ animationDelay: `${index * 50}ms` }}>
                    <Link
                      href={`/inventory/products/${product.id}`}
                      className="flex items-center gap-4 px-4 py-3 text-sm transition-colors hover:bg-muted/40"
                    >
                      <span className="min-w-0 flex-1 truncate font-medium">{product.name}</span>
                      <span aria-hidden="true" className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-muted sm:block">
                        <span
                          className={cn("bar-fill block h-full rounded-full", product.stock_level <= 0 ? "bg-destructive" : "bg-warning")}
                          style={{ width: `${Math.max(share * 100, 4)}%` }}
                        />
                      </span>
                      <span className="shrink-0 text-muted-foreground tabular-nums">
                        <span className={cn("font-medium", product.stock_level <= 0 ? "text-destructive" : "text-warning-text")}>
                          {product.stock_level}
                        </span>{" "}
                        / {product.reorder_threshold} {product.unit}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <CalmNote icon={PackageCheck}>{tx("Nothing is running low right now.")}</CalmNote>
          )}
        </section>

        <section className="space-y-3">
          <SectionLabel>{tx("Expiring within 30 days")}</SectionLabel>
          {expiringSoon.length > 0 ? (
            <ol className={cn(royalFrame, "divide-y divide-border")}>
              {expiringSoon.slice(0, 10).map((item, index) => {
                const urgent = expiresWithinDays(item.expiration_date, 7);
                return (
                  <li key={item.id} className="royal-rise" style={{ animationDelay: `${index * 50}ms` }}>
                    <Link
                      href={`/inventory/products/${item.product_id}`}
                      className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/40"
                    >
                      <span
                        aria-hidden="true"
                        className={cn("size-2 shrink-0 rounded-full", urgent ? "bg-warning" : "bg-gold/60")}
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">{item.product_name}</span>
                      <span className="shrink-0 text-muted-foreground tabular-nums">{item.quantity_remaining}</span>
                      <span className={cn("shrink-0 tabular-nums", urgent ? "font-medium text-warning-text" : "text-muted-foreground")}>
                        {formatExpirationDate(item.expiration_date, tx.locale)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <CalmNote icon={CalendarClock}>{tx("Nothing is expiring soon.")}</CalmNote>
          )}
        </section>
      </div>
    </>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-gold-text">
      <KhatamStar className="size-3.5" />
      {children}
    </h2>
  );
}

/** The quiet "all is well" line for an empty attention list. */
function CalmNote({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className={cn(royalFrame, "flex items-center gap-3 px-4 py-5 text-sm text-muted-foreground")}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-success/10 text-success">
        <Icon className="size-4" />
      </span>
      {children}
    </div>
  );
}

async function RecentMovementsSection() {
  const tx = await getTx();
  const recentMovements = await getInventoryMovements(10);
  return <MovementsTable movements={recentMovements} emptyMessage={tx("No stock movements recorded yet.")} />;
}

function InventoryOverviewSkeleton() {
  return (
    <>
      <Skeleton className="h-28 w-full rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    </>
  );
}

/** Mirrors /compensation's own dashboard shape exactly: a KPI row, two side-by-side "needs attention" cards, and a recent-activity list. */
export default async function InventoryDashboardPage() {
  const tx = await getTx();
  await requirePermission(PERMISSIONS.INVENTORY_VIEW);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={tx("Overview")}
        title={tx("Inventory")}
        description={tx("Products, purchasing, and stock levels.")}
        actions={
          <>
            <Button variant="outline" render={<Link href="/inventory/products" />}>
              {tx("Products")}
            </Button>
            <Button variant="outline" render={<Link href="/inventory/purchase-orders" />}>
              {tx("Purchase Orders")}
            </Button>
          </>
        }
      />

      <Suspense fallback={<InventoryOverviewSkeleton />}>
        <InventoryOverviewSection />
      </Suspense>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-heading text-xl font-medium">{tx("Recent movements")}</h2>
          <Link href="/inventory/movements" className="text-sm font-medium text-gold-text hover:underline">
            {tx("View all")}
          </Link>
        </div>
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
          <RecentMovementsSection />
        </Suspense>
      </section>
    </div>
  );
}
