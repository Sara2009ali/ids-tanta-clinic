import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency } from "@/lib/billing/format";
import type { PatientPaymentRow } from "@/lib/billing/queries";
import { EmptyState } from "@/components/ui/empty-state";
import { EnumLabel } from "@/components/enum-label";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";
import { royalFrame } from "@/lib/interactive-styles";

function formatTimestamp(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(intlLocale(locale), {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Read-only across every invoice this patient has — unlike PaymentsHistory
 * (invoice-detail page), there's no single invoiceId to scope a Void action
 * to here, so no actions column. Corrections happen from the linked invoice.
 */
export async function PatientPaymentsHistory({ payments }: { payments: PatientPaymentRow[] }) {
  const tx = await getTx();
  if (payments.length === 0) {
    return (
      <EmptyState title={tx("No payments recorded yet.")} />
    );
  }

  return (
    <div className={royalFrame}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tx("Invoice")}</TableHead>
            <TableHead>{tx("Type")}</TableHead>
            <TableHead>{tx("Method")}</TableHead>
            <TableHead className="text-end">{tx("Amount")}</TableHead>
            <TableHead>{tx("Date")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((payment) => (
            <TableRow key={payment.id}>
              <TableCell className="font-medium">
                <Link href={`/billing/invoices/${payment.invoice_id}`} className="hover:underline">
                  {payment.invoice_number}
                </Link>
              </TableCell>
              <TableCell>
                <Badge variant={payment.type === "refund" ? "destructive" : "secondary"}>
                  <EnumLabel kind="paymentType" value={payment.type} />
                </Badge>
              </TableCell>
              <TableCell><EnumLabel kind="paymentMethod" value={payment.method} /></TableCell>
              <TableCell className="text-end tabular-nums">{formatCurrency(Number(payment.amount))}</TableCell>
              <TableCell className="text-muted-foreground">{formatTimestamp(payment.paid_at, tx.locale)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
