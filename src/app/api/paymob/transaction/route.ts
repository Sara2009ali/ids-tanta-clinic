import "server-only";

import { NextResponse } from "next/server";
import { getPaymobConfig } from "@/lib/paymob/config";
import { hmacMatches, transactionHmacString } from "@/lib/paymob/hmac";
import { applyTransaction } from "@/lib/subscriptions/webhooks";

/**
 * Paymob "transaction processed" callback (the intention's notification_url).
 * Trusted only when the hmac query parameter matches; anything else is
 * refused without touching the database.
 */
export async function POST(request: Request): Promise<Response> {
  const config = getPaymobConfig();
  if (!config) return NextResponse.json({ error: "Payments are not configured." }, { status: 503 });

  let body: { type?: string; obj?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }
  const obj = body.obj;
  if (!obj || typeof obj !== "object") return NextResponse.json({ error: "Bad request." }, { status: 400 });

  const hmac = new URL(request.url).searchParams.get("hmac");
  if (!hmacMatches(config.hmacSecret, transactionHmacString(obj), hmac)) {
    console.error("paymob transaction callback: bad signature");
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }
  // Only transaction callbacks carry a payment result (card-token callbacks come here too).
  if (body.type && body.type !== "TRANSACTION") return NextResponse.json({ ok: true });

  const order = (obj.order ?? {}) as { merchant_order_id?: unknown };
  try {
    await applyTransaction(
      {
        transactionId: Number(obj.id),
        amountCents: Number(obj.amount_cents),
        specialReference: typeof order.merchant_order_id === "string" ? order.merchant_order_id : null,
        success: obj.success === true,
        pending: obj.pending === true,
      },
      body,
    );
  } catch (error) {
    console.error("paymob transaction callback failed", error);
    return NextResponse.json({ error: "Couldn't process the callback." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
