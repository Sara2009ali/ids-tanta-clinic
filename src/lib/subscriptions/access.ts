import type { Database } from "@/types/database.generated";

export type SubscriptionStatus = Database["public"]["Enums"]["subscription_status"];

export interface SubscriptionSnapshot {
  status: SubscriptionStatus;
  trial_ends_at: string | null;
  current_period_end: string | null;
}

export const PAYMOB_FREQUENCIES = [7, 15, 30, 60, 90, 180, 360] as const;

/**
 * Whether a clinic can use Dentra right now. A missing row never locks a
 * clinic (fail open: a data problem on our side must not stop a clinic
 * from seeing its patients).
 */
export function hasAccess(subscription: SubscriptionSnapshot | null, now: Date = new Date()): boolean {
  if (!subscription) return true;
  const until = (iso: string | null) => iso !== null && new Date(iso).getTime() > now.getTime();
  switch (subscription.status) {
    case "complimentary":
      return true;
    case "trialing":
      return until(subscription.trial_ends_at);
    case "active":
    case "past_due":
    case "canceled":
      return until(subscription.current_period_end);
    case "suspended":
      return false;
  }
}

/** Whole days until `iso`, never negative; null when there's no date. */
export function daysLeft(iso: string | null, now: Date = new Date()): number | null {
  if (!iso) return null;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now.getTime()) / 86_400_000));
}

/** End of a new paid period: from the later of now and the current end, plus the plan's days. */
export function extendPeriod(currentEnd: string | null, frequencyDays: number, now: Date = new Date()): string {
  const start = currentEnd && new Date(currentEnd).getTime() > now.getTime() ? new Date(currentEnd) : now;
  return new Date(start.getTime() + frequencyDays * 86_400_000).toISOString();
}

/**
 * Paymob's subscription callback trigger names, as published (with uneven
 * spelling and casing), reduced to what Dentra does about them.
 */
export type SubscriptionTriggerEffect = "renewed" | "payment_failed" | "suspended" | "canceled" | "resumed" | "created" | "ignore";

export function subscriptionTriggerEffect(triggerType: string): SubscriptionTriggerEffect {
  const key = triggerType.toLowerCase().replace(/[^a-z]/g, "");
  switch (key) {
    case "successfultransaction":
      return "renewed";
    case "failedtransaction":
    case "failedoverduetransaction":
      return "payment_failed";
    case "suspended":
      return "suspended";
    case "canceled":
    case "cancelled":
      return "canceled";
    case "resumed":
      return "resumed";
    case "created":
    case "subscriptioncreated":
      return "created";
    default:
      return "ignore";
  }
}
