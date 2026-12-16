import { redirect } from "next/navigation";
import { InvoiceFormSheet } from "@/components/billing/invoice-form-sheet";
import { InvoicesFilters } from "@/components/billing/invoices-filters";
import { InvoicesTable } from "@/components/billing/invoices-table";
import { Pagination } from "@/components/ui/pagination";
import { buildInvoicesHref, type InvoicesQueryParams } from "@/components/billing/invoices-query-params";
import { searchInvoices } from "@/lib/billing/queries";
import { getCurrentPermissions, requirePermission } from "@/lib/authz/session";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import type { InvoiceStatus } from "@/types/domain";
import { typography } from "@/lib/typography";
import { listVisitTypes } from "@/lib/appointments/queries";
import { getTx } from "@/lib/i18n/server";

const PAGE_SIZE = 20;
const STATUS_VALUES = new Set<InvoiceStatus>(["draft", "unpaid", "partially_paid", "paid", "cancelled"]);

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tx = await getTx();
  await requirePermission(PERMISSIONS.BILLING_VIEW);

  const sp = await searchParams;
  const query = firstParam(sp.query) ?? "";
  const statusRaw = firstParam(sp.status) ?? "";
  const status = STATUS_VALUES.has(statusRaw as InvoiceStatus) ? (statusRaw as InvoiceStatus) : "";
  const pageRaw = Number(firstParam(sp.page));
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;

  const [{ rows, totalCount, pageSize }, permissions, visitTypes] = await Promise.all([
    searchInvoices({ query: query || undefined, status: status || undefined, page, pageSize: PAGE_SIZE }),
    getCurrentPermissions(),
    listVisitTypes(),
  ]);

  const canCreate = hasPermission(permissions, PERMISSIONS.BILLING_EDIT);
  const hasFilters = Boolean(query || status);

  const filterValue: InvoicesQueryParams = {
    query: query || undefined,
    status: status || undefined,
  };
  const baseParams: InvoicesQueryParams = {
    ...filterValue,
    page: page > 1 ? String(page) : undefined,
  };  // A page past the end (e.g. after filtering or deleting) has no rows: start over at page 1.
  if (page > 1 && rows.length === 0) redirect(buildInvoicesHref(baseParams, { page: "1" }));


  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className={typography.pageTitle}>{tx("Invoices")}</h1>
          <p className="text-sm text-muted-foreground">
            {tx(totalCount === 1 ? "{count} invoice" : "{count} invoices", { count: totalCount })}
          </p>
        </div>
        {canCreate && <InvoiceFormSheet visitTypes={visitTypes} />}
      </div>

      <InvoicesFilters value={filterValue} />

      <InvoicesTable rows={rows} hasFilters={hasFilters} />

      {totalCount > 0 && (
        <Pagination
          page={page}
          pageSize={pageSize}
          totalCount={totalCount}
          buildHref={(p) => buildInvoicesHref(baseParams, { page: String(p) })}
        />
      )}
    </div>
  );
}
