import { requireStaff } from "@/lib/auth/session";
import { getCurrentPermissions } from "@/lib/authz/session";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { AmbientBackdrop } from "@/components/layout/ambient-backdrop";
import { BranchProvider } from "@/components/branches/branch-provider";
import { getBranchContext } from "@/lib/branches/queries";
import { SubscriptionGate, type SubscriptionNotice } from "@/components/subscriptions/subscription-gate";
import { getClinicSubscription, type ClinicSubscription } from "@/lib/subscriptions/queries";
import { daysLeft, hasAccess } from "@/lib/subscriptions/access";
import { isBillingEnforced } from "@/lib/paymob/config";
import { hasPermission, PERMISSIONS } from "@/lib/authz/permissions";
import { isDemoClinic } from "@/lib/demo/config";
import { DemoBanner } from "@/components/layout/demo-banner";
import { Denny } from "@/components/assistant/denny";
import { supportWhatsAppNumber } from "@/lib/assistant/guides";

/** Trial reminders start a week before the end. */
const TRIAL_NOTICE_DAYS = 7;

function subscriptionNotice(subscription: ClinicSubscription | null): SubscriptionNotice | null {
  if (!subscription) return null;
  switch (subscription.status) {
    case "trialing": {
      const days = daysLeft(subscription.trial_ends_at);
      if (days === null) return null;
      if (days === 0) return { kind: "trial_ended", date: subscription.trial_ends_at };
      return days <= TRIAL_NOTICE_DAYS ? { kind: "trial", days } : null;
    }
    case "past_due":
      return { kind: "past_due", date: subscription.current_period_end };
    case "canceled":
      return { kind: "canceled", date: subscription.current_period_end };
    case "suspended":
      return { kind: "suspended" };
    default:
      return null;
  }
}

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Notification data is fetched independently inside Topbar's own Suspense
  // boundary (see NotificationBellServer) — it only feeds the bell dropdown,
  // so it shouldn't block the page's own content on every navigation.
  const [staff, permissions, branchContext, subscription] = await Promise.all([
    requireStaff(),
    getCurrentPermissions(),
    getBranchContext(),
    getClinicSubscription(),
  ]);
  // The demo clinic never locks and shows no trial reminders.
  const demo = isDemoClinic(staff.clinic_id);
  const locked = !demo && isBillingEnforced() && staff.role !== "super_admin" && !hasAccess(subscription);

  return (
    <BranchProvider value={branchContext}>
      <div className="flex min-h-svh">
        <Sidebar permissions={permissions} role={staff.role} />
        <div className="relative isolate flex min-w-0 flex-1 flex-col">
          <AmbientBackdrop />
          <Topbar
            fullName={staff.full_name}
            role={staff.role}
            permissions={permissions}
            multiBranch={branchContext.branches.length > 1}
          />
          <main className="flex-1 overflow-y-auto p-4 pb-24 sm:p-6 sm:pb-24">
            <div className="mx-auto max-w-[1800px]">
              {demo && <DemoBanner />}
              <SubscriptionGate
                locked={locked}
                canManage={hasPermission(permissions, PERMISSIONS.SETTINGS_MANAGE)}
                notice={demo ? null : subscriptionNotice(subscription)}
              >
                {children}
              </SubscriptionGate>
            </div>
          </main>
        </div>
      </div>
      {!locked && (
        <Denny
          staffId={staff.id}
          permissions={permissions}
          supportNumber={supportWhatsAppNumber(process.env.DENTRA_SUPPORT_WHATSAPP)}
        />
      )}
    </BranchProvider>
  );
}
