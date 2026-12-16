import "server-only";

import { NextResponse } from "next/server";
import { getPaymobConfig } from "@/lib/paymob/config";
import { hmacMatches, subscriptionHmacString } from "@/lib/paymob/hmac";
import { applySubscriptionEvent } from "@/lib/subscriptions/webhooks";

/**
 * Paymob subscription callback (the plan's webhook_url): renewals, failed
 * renewals, suspend/resume/cancel. The hmac is in the body and signs
 * `${trigger_type}for${subscription_data.id}`.
 */
export async function POST(request: Request): Promise<Response> {
  const config = getPaymobConfig();
  if (!config) return NextResponse.json({ error: "Payments are not configured." }, { status: 503 });

  let body: {
    trigger_type?: unknown;
    hmac?: unknown;
    paymob_request_id?: unknown;
    subscription_data?: { id?: unknown; initial_transaction?: unknown; next_billing?: unknown; updated_at?: unknown };
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }
  const trigger = typeof body.trigger_type === "string" ? body.trigger_type : null;
  const data = body.subscription_data;
  const subscriptionId = Number(data?.id);
  if (!trigger || !data || !Number.isInteger(subscriptionId)) return NextResponse.json({ error: "Bad request." }, { status: 400 });

  if (!hmacMatches(config.hmacSecret, subscriptionHmacString(trigger, subscriptionId), typeof body.hmac === "string" ? body.hmac : null)) {
    console.error("paymob subscription callback: bad signature");
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  try {
    await applySubscriptionEvent(
      trigger,
      {
        id: subscriptionId,
        initial_transaction: typeof data.initial_transaction === "number" || typeof data.initial_transaction === "string" ? data.initial_transaction : null,
        next_billing: typeof data.next_billing === "string" ? data.next_billing : null,
        updated_at: typeof data.updated_at === "string" ? data.updated_at : null,
      },
      typeof body.paymob_request_id === "string" || typeof body.paymob_request_id === "number" ? String(body.paymob_request_id) : null,
      body,
    );
  } catch (error) {
    console.error("paymob subscription callback failed", error);
    return NextResponse.json({ error: "Couldn't process the callback." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
