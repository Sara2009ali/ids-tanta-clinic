import { BackLink } from "@/components/layout/back-link";
import { SubscriptionPanel } from "@/components/subscriptions/subscription-panel";
import { requirePermission } from "@/lib/authz/session";
import { PERMISSIONS } from "@/lib/authz/permissions";
import { getPaymobConfig } from "@/lib/paymob/config";
import { getClinicSubscription, listCheckouts, listPlans } from "@/lib/subscriptions/queries";
import { getTx } from "@/lib/i18n/server";
import { typography } from "@/lib/typography";

export default async function SubscriptionSettingsPage({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
  const [tx, subscription, plans, checkouts, params] = await Promise.all([
    getTx(),
    getClinicSubscription(),
    listPlans(),
    listCheckouts(),
    searchParams,
  ]);
  const payment = params.payment === "success" || params.payment === "failed" ? params.payment : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <BackLink href="/settings" ariaLabel={tx("Back to settings")} />
        <div>
          <h1 className={typography.pageTitle}>{tx("Subscription")}</h1>
          <p className="text-sm text-muted-foreground">{tx("Your clinic's Dentra plan and payments.")}</p>
        </div>
      </div>
      <SubscriptionPanel
        subscription={subscription}
        plans={plans.filter((plan) => plan.is_active)}
        checkouts={checkouts}
        paymentsReady={getPaymobConfig() !== null}
        payment={payment}
      />
    </div>
  );
}
