import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { extendPeriod, subscriptionTriggerEffect } from "@/lib/subscriptions/access";
import type { Json } from "@/types/database.generated";

/**
 * Applies Paymob callbacks to Dentra's subscription tables. Callers have
 * already checked the HMAC signature. Everything here is safe to run twice:
 * each callback is recorded once (subscription_events dedupe) and a paid
 * checkout is never applied again.
 */

type Admin = ReturnType<typeof createAdminClient>;

/** false when this exact callback was already handled. */
async function recordEvent(admin: Admin, source: "transaction" | "subscription", event: string, externalKey: string, payload: unknown) {
  const { error } = await admin
    .from("subscription_events")
    .insert({ source, event, external_key: externalKey, payload: payload as Json });
  if (error?.code === "23505") return false;
  if (error) throw error;
  return true;
}

async function linkSubscriptionId(admin: Admin, clinicId: string, transactionId: number) {
  const { data } = await admin
    .from("subscription_events")
    .select("payload")
    .eq("source", "subscription")
    .eq("payload->subscription_data->>initial_transaction", String(transactionId))
    .limit(1)
    .maybeSingle();
  const subscriptionId = Number((data?.payload as { subscription_data?: { id?: unknown } } | null)?.subscription_data?.id);
  if (Number.isInteger(subscriptionId) && subscriptionId > 0) {
    await admin.from("clinic_subscriptions").update({ paymob_subscription_id: subscriptionId }).eq("clinic_id", clinicId);
  }
}

export interface PaidTransaction {
  transactionId: number;
  amountCents: number;
  specialReference: string | null;
  success: boolean;
  pending: boolean;
}

export async function applyTransaction(tx: PaidTransaction, payload: unknown): Promise<void> {
  const admin = createAdminClient();
  const fresh = await recordEvent(
    admin,
    "transaction",
    tx.success ? "success" : tx.pending ? "pending" : "failed",
    `${tx.transactionId}:${tx.success}:${tx.pending}`,
    payload,
  );
  if (!fresh || !tx.specialReference) return;

  const { data: checkout } = await admin
    .from("subscription_checkouts")
    .select("id, clinic_id, plan_id, amount_egp, status, subscription_plans ( frequency_days )")
    .eq("special_reference", tx.specialReference)
    .maybeSingle();
  if (!checkout || checkout.status === "paid") return;

  if (!tx.success) {
    if (!tx.pending) await admin.from("subscription_checkouts").update({ status: "failed" }).eq("id", checkout.id);
    return;
  }

  if (tx.amountCents !== Math.round(Number(checkout.amount_egp) * 100)) {
    console.error("paymob: paid amount doesn't match the checkout", { checkout: checkout.id, amountCents: tx.amountCents });
    return;
  }

  const { data: claimed } = await admin
    .from("subscription_checkouts")
    .update({ status: "paid", paymob_transaction_id: tx.transactionId })
    .eq("id", checkout.id)
    .neq("status", "paid")
    .select("id");
  if (!claimed?.length) return;

  const frequencyDays = (checkout.subscription_plans as unknown as { frequency_days: number } | null)?.frequency_days ?? 30;
  const { data: current } = await admin
    .from("clinic_subscriptions")
    .select("current_period_end")
    .eq("clinic_id", checkout.clinic_id)
    .maybeSingle();
  await admin
    .from("clinic_subscriptions")
    .upsert({
      clinic_id: checkout.clinic_id,
      status: "active",
      plan_id: checkout.plan_id,
      current_period_end: extendPeriod(current?.current_period_end ?? null, frequencyDays),
    });
  await linkSubscriptionId(admin, checkout.clinic_id, tx.transactionId);
}

interface SubscriptionData {
  id: number;
  initial_transaction?: number | string | null;
  next_billing?: string | null;
  updated_at?: string | null;
}

export async function applySubscriptionEvent(
  triggerType: string,
  data: SubscriptionData,
  paymobRequestId: string | null,
  payload: unknown,
): Promise<void> {
  const admin = createAdminClient();
  const fresh = await recordEvent(
    admin,
    "subscription",
    triggerType,
    `${data.id}:${triggerType}:${paymobRequestId ?? data.updated_at ?? ""}`,
    payload,
  );
  if (!fresh) return;

  let { data: row } = await admin
    .from("clinic_subscriptions")
    .select("clinic_id, status, current_period_end, subscription_plans ( frequency_days )")
    .eq("paymob_subscription_id", data.id)
    .maybeSingle();

  if (!row && data.initial_transaction) {
    const { data: checkout } = await admin
      .from("subscription_checkouts")
      .select("clinic_id")
      .eq("paymob_transaction_id", Number(data.initial_transaction))
      .maybeSingle();
    if (checkout) {
      await admin.from("clinic_subscriptions").update({ paymob_subscription_id: data.id }).eq("clinic_id", checkout.clinic_id);
      ({ data: row } = await admin
        .from("clinic_subscriptions")
        .select("clinic_id, status, current_period_end, subscription_plans ( frequency_days )")
        .eq("clinic_id", checkout.clinic_id)
        .maybeSingle());
    }
  }
  // Not linked yet (the payment callback hasn't arrived): applyTransaction links it from the stored event.
  if (!row || row.status === "complimentary") return;

  const frequencyDays = (row.subscription_plans as unknown as { frequency_days: number } | null)?.frequency_days ?? 30;
  const nextBilling = data.next_billing ? new Date(data.next_billing) : null;
  const laterEnd = (fallback: string) => {
    if (!nextBilling || Number.isNaN(nextBilling.getTime())) return fallback;
    const current = row.current_period_end ? new Date(row.current_period_end).getTime() : 0;
    return new Date(Math.max(current, nextBilling.getTime())).toISOString();
  };

  const effect = subscriptionTriggerEffect(triggerType);
  const update =
    effect === "renewed"
      ? { status: "active" as const, current_period_end: laterEnd(extendPeriod(row.current_period_end, frequencyDays)) }
      : effect === "created"
        ? { current_period_end: laterEnd(row.current_period_end ?? extendPeriod(null, frequencyDays)) }
        : effect === "payment_failed"
          ? { status: "past_due" as const }
          : effect === "suspended"
            ? { status: "suspended" as const }
            : effect === "canceled"
              ? { status: "canceled" as const }
              : effect === "resumed"
                ? { status: "active" as const }
                : null;
  if (update) await admin.from("clinic_subscriptions").update(update).eq("clinic_id", row.clinic_id);
}
