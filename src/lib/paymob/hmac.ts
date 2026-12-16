import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Paymob callback signatures (HMAC-SHA512 with the account's HMAC secret).
 *
 * Transaction callbacks (developers.paymob.com → Webhook callbacks and HMAC →
 * HMAC transaction callback): the values of these keys, in this order,
 * concatenated. POST ("processed") callbacks carry them in a JSON `obj`
 * with nested `order.id` / `source_data.*`; the GET redirect carries them
 * as query parameters, with `id` and `order_id`. The hmac itself comes as
 * the `hmac` query parameter in both cases.
 *
 * Subscription callbacks (Subscription → HMAC calculation for subscription
 * callback): the string is `${trigger_type}for${subscription_data.id}`, and
 * the hmac comes in the JSON body.
 */
const TRANSACTION_KEYS = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
] as const;

function asText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

/** The string to sign for a POST transaction callback's `obj`. */
export function transactionHmacString(obj: Record<string, unknown>): string {
  const sourceData = (obj.source_data ?? {}) as Record<string, unknown>;
  const order = obj.order as Record<string, unknown> | number | string | null | undefined;
  return TRANSACTION_KEYS.map((key) => {
    if (key === "order") return asText(order && typeof order === "object" ? order.id : order);
    if (key.startsWith("source_data.")) return asText(sourceData[key.slice("source_data.".length)]);
    return asText(obj[key]);
  }).join("");
}

/** The string to sign for the GET redirect back to Dentra (query parameters). */
export function redirectHmacString(params: URLSearchParams): string {
  return TRANSACTION_KEYS.map((key) => params.get(key === "order" ? "order_id" : key) ?? "").join("");
}

export function subscriptionHmacString(triggerType: string, subscriptionId: string | number): string {
  return `${triggerType}for${subscriptionId}`;
}

export function hmacSha512(secret: string, data: string): string {
  return createHmac("sha512", secret).update(data).digest("hex");
}

/** Constant-time comparison; false for anything missing or malformed. */
export function hmacMatches(secret: string, data: string, received: string | null | undefined): boolean {
  if (!secret || !received) return false;
  const expected = Buffer.from(hmacSha512(secret, data), "utf8");
  const given = Buffer.from(received.trim().toLowerCase(), "utf8");
  return expected.length === given.length && timingSafeEqual(expected, given);
}
