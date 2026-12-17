import Link from "next/link";
import { Suspense } from "react";
import { FileText } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { InvoiceFormSheet } from "@/components/billing/invoice-form-sheet";
import { TreasuryBand } from "@/components/billing/treasury-band";
import { InvoiceLedger } from "@/components/billing/invoice-ledger";
import { royalFrame } from "@/lib/interactive-styles";
import { getBillingDashboardCounts, searchInvoices } from "@/lib/billing/queries";
import { getCurrentPermissions, requirePermission } from "@/lib/authz/session";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import { listVisitTypes } from "@/lib/appointments/queries";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";
import { cn } from "@/lib/utils";

/**
 * The treasury band and Recent Invoices each get their own Suspense boundary
 * so the header/New Invoice button (gated only on the already-cached
 * `permissions`) can paint immediately instead of waiting on
 * getBillingDashboardCounts()'s 4-query fan-out or the invoice list.
 */
async function BillingTreasury() {
  const tx = await getTx();
  const counts = await getBillingDashboardCounts();
  const month = new Intl.DateTimeFormat(intlLocale(tx.locale), {
    month: "long",
    year: "numeric",
    timeZone: APP_TIMEZONE,
  }).format(new Date());

  return (
    <TreasuryBand
      primary={{ label: tx("Paid This Month"), value: counts.paidThisMonth, decimals: 2 }}
      caption={month}
      metrics={[
        { label: tx("Outstanding Balance"), value: counts.outstandingTotal, decimals: 2, gold: true },
        { label: tx("Unpaid Invoices"), value: counts.unpaidCount, href: "/billing/invoices?status=unpaid" },
        { label: tx("Draft Invoices"), value: counts.draftCount, href: "/billing/invoices?status=draft" },
      ]}
    />
  );
}

async function RecentInvoicesLedger() {
  const tx = await getTx();
  const recent = await searchInvoices({ pageSize: 8 });

  if (recent.rows.length === 0) {
    return (
      <EmptyState
        illustration="documents"
        title={tx("No invoices yet")}
        description={tx("Invoices you create will appear here, with quick access to their payment history.")}
      />
    );
  }

  return <InvoiceLedger rows={recent.rows} />;
}

function TreasurySkeleton() {
  return <Skeleton className="h-[13.5rem] w-full rounded-2xl sm:h-[10.5rem] xl:h-[6.5rem]" />;
}

function LedgerSkeleton() {
  return (
    <div className={cn(royalFrame, "divide-y divide-border/70")}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-3.5">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-28" />
          </div>
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

export default async function BillingDashboardPage() {
  const tx = await getTx();
  // Hard-gated, unlike /appointments or /reception — billing.view isn't
  // granted to every role (dentist/assistant hold neither billing.view nor
  // billing.edit in 0007_reapply_rbac.sql), and RLS alone would otherwise
  // render this page as a confusing wall of zeros instead of a clean
  // "not for you" redirect.
  await requirePermission(PERMISSIONS.BILLING_VIEW);

  const [permissions, visitTypes] = await Promise.all([getCurrentPermissions(), listVisitTypes()]);
  const canEdit = hasPermission(permissions, PERMISSIONS.BILLING_EDIT);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={tx("Overview")}
        title={tx("Billing")}
        description={tx("Invoices, payments, and outstanding balances.")}
        actions={
          <>
            <Button variant="outline" render={<Link href="/billing/invoices" />}>
              <FileText className="size-4" />
              {tx("All Invoices")}
            </Button>
            {canEdit && <InvoiceFormSheet visitTypes={visitTypes} />}
          </>
        }
      />

      <Suspense fallback={<TreasurySkeleton />}>
        <BillingTreasury />
      </Suspense>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-heading text-xl font-medium">{tx("Recent Invoices")}</h2>
          <Link href="/billing/invoices" className="text-sm font-medium text-gold-text hover:underline">
            {tx("View all")}
          </Link>
        </div>
        <Suspense fallback={<LedgerSkeleton />}>
          <RecentInvoicesLedger />
        </Suspense>
      </section>
    </div>
  );
}
