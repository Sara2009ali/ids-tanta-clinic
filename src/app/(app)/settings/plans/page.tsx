import { BackLink } from "@/components/layout/back-link";
import { PlansManager } from "@/components/subscriptions/plans-manager";
import { requireRole } from "@/lib/auth/session";
import { getPaymobConfig } from "@/lib/paymob/config";
import { getTrialDays, listPlans } from "@/lib/subscriptions/queries";
import { getTx } from "@/lib/i18n/server";
import { typography } from "@/lib/typography";

/** Dentra's own price list — super admin only. */
export default async function PlansSettingsPage() {
  await requireRole(["super_admin"]);
  const [tx, plans, trialDays] = await Promise.all([getTx(), listPlans(), getTrialDays()]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <BackLink href="/settings" ariaLabel={tx("Back to settings")} />
        <div>
          <h1 className={typography.pageTitle}>{tx("Dentra plans")}</h1>
          <p className="text-sm text-muted-foreground">{tx("The plans clinics can subscribe to, and the length of the free trial.")}</p>
        </div>
      </div>
      <PlansManager plans={plans} trialDays={trialDays} paymentsReady={getPaymobConfig() !== null} />
    </div>
  );
}
