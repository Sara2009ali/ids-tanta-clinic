import { msg } from "@/lib/i18n/ui-text";
import type { SubscriptionStatus } from "@/lib/subscriptions/access";

export const FREQUENCY_LABELS: Record<number, string> = {
  7: msg("Weekly"),
  15: msg("Every 2 weeks"),
  30: msg("Monthly"),
  60: msg("Every 2 months"),
  90: msg("Every 3 months"),
  180: msg("Every 6 months"),
  360: msg("Yearly"),
};

export const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  complimentary: msg("Free"),
  trialing: msg("Free trial"),
  active: msg("Active"),
  past_due: msg("Payment failed"),
  suspended: msg("Suspended"),
  canceled: msg("Canceled"),
};

export const CHECKOUT_STATUS_LABELS: Record<string, string> = {
  pending: msg("Not completed"),
  paid: msg("Paid"),
  failed: msg("Failed"),
};
