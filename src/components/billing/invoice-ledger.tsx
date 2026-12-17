import Link from "next/link";
import { MonogramAvatar } from "@/components/brand/monogram";
import { InvoiceStatusBadge } from "@/components/billing/invoice-status-badge";
import { PaidBar, paidShare } from "@/components/billing/paid-bar";
import { formatCurrency } from "@/lib/billing/format";
import type { InvoiceListRow } from "@/lib/billing/queries";
import { royalFrame } from "@/lib/interactive-styles";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";

/** Invoices as a ledger: who, which invoice and when, how much of it is paid, and the amount. */
export async function InvoiceLedger({ rows }: { rows: InvoiceListRow[] }) {
  const tx = await getTx();
  const dateFormat = new Intl.DateTimeFormat(intlLocale(tx.locale), { day: "numeric", month: "short", year: "numeric" });

  return (
    <ol className={cn(royalFrame, "divide-y divide-border/70")}>
      {rows.map((row, index) => {
        const share = paidShare(Number(row.paid_amount), Number(row.total), row.status);
        return (
          <li key={row.id} className="royal-rise" style={{ animationDelay: `${index * 50}ms` }}>
            <Link
              href={`/billing/invoices/${row.id}`}
              className="flex items-center gap-3 px-4 py-3.5 transition-colors outline-none hover:bg-muted/40 focus-visible:bg-muted/50 sm:gap-4 sm:px-5"
            >
              <MonogramAvatar name={row.patient_name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{row.patient_name}</p>
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span dir="ltr" className="font-mono text-gold-text">
                    {row.invoice_number}
                  </span>
                  <span aria-hidden="true" className="size-1 rounded-full bg-border" />
                  <span>{dateFormat.format(new Date(row.issued_date))}</span>
                </p>
              </div>
              <PaidBar
                share={share}
                label={share === null ? undefined : tx("{percent}% paid", { percent: Math.round(share * 100) })}
                className="hidden w-28 md:block"
              />
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="font-heading text-base font-medium tabular-nums">{formatCurrency(Number(row.total))}</span>
                <InvoiceStatusBadge status={row.status} />
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
