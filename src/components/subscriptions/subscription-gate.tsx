"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTx } from "@/components/locale-provider";
import { formatShortDate } from "@/lib/i18n/format";

export type SubscriptionNotice =
  | { kind: "trial"; days: number }
  | { kind: "trial_ended"; date: string | null }
  | { kind: "past_due"; date: string | null }
  | { kind: "canceled"; date: string | null }
  | { kind: "suspended" };

/**
 * Shows a short subscription notice to people who manage the clinic, and —
 * only when DENTRA_BILLING_ENFORCED is on — replaces every page except the
 * subscription page with a "subscription ended" screen.
 */
export function SubscriptionGate({
  locked,
  canManage,
  notice,
  children,
}: {
  locked: boolean;
  canManage: boolean;
  notice: SubscriptionNotice | null;
  children: React.ReactNode;
}) {
  const tx = useTx();
  const pathname = usePathname();
  const onSubscriptionPage = pathname.startsWith("/settings/subscription");
  const date = (iso: string | null) => formatShortDate(iso, tx.locale);

  if (locked && !onSubscriptionPage) {
    return (
      <div className="mx-auto mt-16 max-w-md space-y-4 rounded-2xl border border-border p-6 text-center">
        <Lock className="mx-auto size-8 text-muted-foreground" />
        <h1 className="text-lg font-semibold">{tx("Your clinic's Dentra subscription has ended")}</h1>
        <p className="text-sm text-muted-foreground">
          {canManage
            ? tx("Your data is safe. Subscribe to continue using Dentra.")
            : tx("Your data is safe. Ask the clinic's manager to renew the subscription.")}
        </p>
        {canManage && <Button render={<Link href="/settings/subscription" />}>{tx("Go to subscription")}</Button>}
      </div>
    );
  }

  let message: string | null = null;
  if (canManage && notice && !onSubscriptionPage) {
    switch (notice.kind) {
      case "trial":
        message = tx("Free trial: {days} days left.", { days: notice.days });
        break;
      case "trial_ended":
        message = tx("Your free trial ended on {date}.", { date: date(notice.date) });
        break;
      case "past_due":
        message = tx("The last renewal payment failed. You can use Dentra until {date}.", { date: date(notice.date) });
        break;
      case "canceled":
        message = tx("Renewal is canceled. You can use Dentra until {date}.", { date: date(notice.date) });
        break;
      case "suspended":
        message = tx("Your subscription is suspended. Contact Dentra support.");
        break;
    }
  }

  return (
    <>
      {message && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">
          <span>{message}</span>
          <Link href="/settings/subscription" className="font-medium underline underline-offset-4">
            {tx("Manage subscription")}
          </Link>
        </div>
      )}
      {children}
    </>
  );
}
