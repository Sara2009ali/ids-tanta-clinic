import "server-only";

import { PAYMOB_API_BASE, PAYMOB_CHECKOUT_BASE, type PaymobConfig } from "@/lib/paymob/config";

/** Minimal Paymob client: only the calls Dentra's subscriptions need. */

export class PaymobError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: { method: "GET" | "POST"; authorization?: string; body?: unknown }): Promise<T> {
  const response = await fetch(`${PAYMOB_API_BASE}/${path}`, {
    method: init.method,
    headers: {
      "Content-Type": "application/json",
      ...(init.authorization ? { Authorization: init.authorization } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  let parsed: unknown = text;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    // keep the raw text
  }
  if (!response.ok) throw new PaymobError(`Paymob ${init.method} ${path} failed (${response.status})`, response.status, parsed);
  return parsed as T;
}

/** Auth token for the subscription APIs (valid for an hour; fetched per use). */
async function authToken(config: PaymobConfig): Promise<string> {
  const { token } = await call<{ token: string }>("api/auth/tokens", { method: "POST", body: { api_key: config.apiKey } });
  return token;
}

export async function createPaymobPlan(
  config: PaymobConfig,
  plan: { name: string; frequencyDays: number; amountCents: number },
): Promise<number> {
  const token = await authToken(config);
  const created = await call<{ id: number }>("api/acceptance/subscription-plans", {
    method: "POST",
    authorization: `Bearer ${token}`,
    body: {
      frequency: plan.frequencyDays,
      name: plan.name,
      webhook_url: `${config.appUrl}/api/paymob/subscription`,
      plan_type: "rent",
      amount_cents: plan.amountCents,
      use_transaction_amount: false,
      is_active: true,
      integration: config.motoIntegrationId,
    },
  });
  return created.id;
}

export async function setPaymobPlanActive(config: PaymobConfig, paymobPlanId: number, active: boolean): Promise<void> {
  const token = await authToken(config);
  await call(`api/acceptance/subscription-plans/${paymobPlanId}/${active ? "resume" : "suspend"}`, {
    method: "POST",
    authorization: `Bearer ${token}`,
  });
}

export async function cancelPaymobSubscription(config: PaymobConfig, subscriptionId: number): Promise<void> {
  const token = await authToken(config);
  await call(`api/acceptance/subscriptions/${subscriptionId}/cancel`, { method: "POST", authorization: `Bearer ${token}` });
}

export interface SubscriptionIntentionInput {
  amountCents: number;
  itemName: string;
  paymobPlanId: number;
  specialReference: string;
  billing: { firstName: string; lastName: string; email: string; phone: string };
  extras: Record<string, string>;
}

/** Starts the first (3-D Secure) payment that saves the card and creates the Paymob subscription. */
export async function createSubscriptionIntention(
  config: PaymobConfig,
  input: SubscriptionIntentionInput,
): Promise<{ intentionId: string; checkoutUrl: string }> {
  const created = await call<{ id: string; client_secret: string }>("v1/intention/", {
    method: "POST",
    authorization: `Token ${config.secretKey}`,
    body: {
      amount: input.amountCents,
      currency: "EGP",
      payment_methods: [config.cardIntegrationId],
      subscription_plan_id: input.paymobPlanId,
      items: [{ name: input.itemName.slice(0, 50), amount: input.amountCents, quantity: 1 }],
      billing_data: {
        first_name: input.billing.firstName.slice(0, 50),
        last_name: input.billing.lastName.slice(0, 50),
        email: input.billing.email,
        phone_number: input.billing.phone,
        // Paymob expects these keys; a clinic subscription has no shipping address.
        apartment: "NA",
        floor: "NA",
        street: "NA",
        building: "NA",
        city: "NA",
        state: "NA",
        country: "EG",
      },
      special_reference: input.specialReference,
      notification_url: `${config.appUrl}/api/paymob/transaction`,
      redirection_url: `${config.appUrl}/settings/subscription/return`,
      extras: input.extras,
    },
  });
  const checkoutUrl = `${PAYMOB_CHECKOUT_BASE}/?publicKey=${encodeURIComponent(config.publicKey)}&clientSecret=${encodeURIComponent(created.client_secret)}`;
  return { intentionId: String(created.id), checkoutUrl };
}
