import Link from "next/link";
import { GitBranch, TriangleAlert } from "lucide-react";
import { BranchesOverview } from "@/components/branches/branches-overview";
import { PageHeader } from "@/components/layout/page-header";
import { GlidingTabs } from "@/components/motion/gliding-tabs";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { getBranchContext } from "@/lib/branches/queries";
import { parseSummaryPeriod } from "@/lib/branches/summary";
import { getBranchesSummary } from "@/lib/branches/summary-queries";
import { getTx } from "@/lib/i18n/server";

/**
 * All branches on one screen, for the owner. Admins only (settings.manage):
 * it compares money across branches, which front-desk roles don't need.
 */
export default async function BranchesSummaryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const staff = await requirePermission([PERMISSIONS.SETTINGS_MANAGE, PERMISSIONS.BILLING_VIEW, PERMISSIONS.APPOINTMENTS_VIEW]);
  const [tx, sp, { branches }] = await Promise.all([getTx(), searchParams, getBranchContext()]);
  const period = parseSummaryPeriod(sp.period);
  const multiBranch = branches.length > 1;
  const summary = multiBranch && staff.clinic_id ? await getBranchesSummary(staff.clinic_id, period) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={tx("Overview")}
        title={tx("Branches summary")}
        description={tx("What happened in every branch, on one screen.")}
        actions={
          multiBranch && (
            <GlidingTabs
              ariaLabel={tx("Period")}
              activeKey={period}
              tabs={[
                { key: "today", label: tx("Today"), href: "/branches" },
                { key: "yesterday", label: tx("Yesterday"), href: "/branches?period=yesterday" },
                { key: "week", label: tx("Last 7 days"), href: "/branches?period=week" },
              ]}
            />
          )
        }
      />
      {!multiBranch ? (
        <EmptyState
          icon={GitBranch}
          title={tx("You have one branch")}
          description={tx("Add another branch and this page will show them side by side.")}
          action={
            <Link href="/settings/branches" className={buttonVariants()}>
              {tx("Manage branches")}
            </Link>
          }
        />
      ) : summary ? (
        <BranchesOverview branches={summary} period={period} />
      ) : (
        <EmptyState
          icon={TriangleAlert}
          title={tx("Couldn't load the branches summary")}
          description={tx("Check your connection and refresh the page.")}
        />
      )}
    </div>
  );
}
