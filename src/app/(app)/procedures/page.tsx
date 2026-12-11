import Link from "next/link";
import { Tags } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { VisitTypesFilters } from "@/components/procedures/visit-types-filters";
import { VisitTypesManager } from "@/components/procedures/visit-types-manager";
import type { VisitTypesQueryParams } from "@/components/procedures/visit-types-query-params";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { listVisitTypesForManagement, type VisitTypeForManagement } from "@/lib/appointments/queries";
import { getLocale, getDictionary } from "@/lib/i18n/server";
import { typography } from "@/lib/typography";
import { getTx } from "@/lib/i18n/server";

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Filtering happens here, in memory, over the clinic's full visit-type list
 * — no new query/RPC, matching the "fetch broad, filter in JS" convention
 * already accepted at this app's established scale (e.g. filterRules() on
 * /compensation/rules).
 */
function filterVisitTypes(
  visitTypes: VisitTypeForManagement[],
  params: VisitTypesQueryParams,
): VisitTypeForManagement[] {
  const query = params.query?.trim().toLowerCase();

  return visitTypes.filter((visitType) => {
    if (params.status === "active" && !visitType.is_active) return false;
    if (params.status === "inactive" && visitType.is_active) return false;
    if (query && !visitType.name.toLowerCase().includes(query)) return false;
    return true;
  });
}

export default async function ProceduresPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tx = await getTx();
  // Hard-gated (redirects non-admins to /dashboard), same as
  // /appointments/chairs and /appointments/doctor-schedule — this is
  // clinic configuration, not a view every clinic staff member should reach,
  // even though it's now a standalone top-level module rather than nested
  // under Appointments.
  await requirePermission(PERMISSIONS.SETTINGS_MANAGE);

  const sp = await searchParams;
  const filterValue: VisitTypesQueryParams = {
    query: firstParam(sp.query) || undefined,
    status: (firstParam(sp.status) as VisitTypesQueryParams["status"]) || undefined,
  };
  const hasFilters = Boolean(filterValue.query || filterValue.status);

  const [visitTypes, locale] = await Promise.all([listVisitTypesForManagement(), getLocale()]);
  const priceListsDict = getDictionary(locale).settings;
  const filteredVisitTypes = filterVisitTypes(visitTypes, filterValue);
  // Suggestions come from the full clinic catalog, not the filtered view —
  // a category shouldn't disappear from the "add procedure" autocomplete
  // just because the admin is currently filtered down to "Disabled".
  const categories = Array.from(
    new Set(visitTypes.map((visitType) => visitType.category).filter((category): category is string => !!category)),
  ).sort((a, b) => a.localeCompare(b));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className={typography.pageTitle}>{tx("Procedures")}</h1>
          <p className="text-sm text-muted-foreground">
            {tx("Add, rename, enable/disable, or remove the procedures your clinic offers.")}
          </p>
        </div>
        <Button size="sm" variant="outline" render={<Link href="/procedures/price-lists" />}>
          <Tags className="size-4" />
          {priceListsDict.managePriceLists}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{tx("All procedures")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <VisitTypesFilters value={filterValue} />
          <VisitTypesManager visitTypes={filteredVisitTypes} hasFilters={hasFilters} categories={categories} />
        </CardContent>
      </Card>
    </div>
  );
}
