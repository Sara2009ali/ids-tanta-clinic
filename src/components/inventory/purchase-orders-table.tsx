import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PurchaseOrderStatusBadge } from "@/components/inventory/purchase-order-status-badge";
import type { PurchaseOrderStatus } from "@/types/domain";
import type { PurchaseOrderForList } from "@/lib/inventory/queries";
import { EmptyState } from "@/components/ui/empty-state";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";

function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale));
}

export async function PurchaseOrdersTable({ orders }: { orders: PurchaseOrderForList[] }) {
  const tx = await getTx();
  if (orders.length === 0) {
    return (
      <EmptyState title={tx("No purchase orders yet.")} />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tx("Reference")}</TableHead>
            <TableHead>{tx("Supplier")}</TableHead>
            <TableHead>{tx("Order date")}</TableHead>
            <TableHead>{tx("Status")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <TableRow key={order.id}>
              <TableCell>
                <Link href={`/inventory/purchase-orders/${order.id}`} className="font-medium hover:underline">
                  {order.reference_number || `PO-${order.id.slice(0, 8)}`}
                </Link>
              </TableCell>
              <TableCell className="text-muted-foreground">{order.supplier_name}</TableCell>
              <TableCell className="text-muted-foreground">{formatDate(order.order_date, tx.locale)}</TableCell>
              <TableCell>
                <PurchaseOrderStatusBadge status={order.status as PurchaseOrderStatus} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
