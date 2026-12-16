import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth/session";
import { getPaymobConfig } from "@/lib/paymob/config";
import { hmacMatches, redirectHmacString } from "@/lib/paymob/hmac";
import { applyTransaction } from "@/lib/subscriptions/webhooks";

/**
 * Where Paymob sends the browser after the payment page. The result in the
 * query string is applied only if its hmac checks out (the server callback
 * does the same, whichever arrives first); then back to the subscription page.
 */
export default async function SubscriptionReturnPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") params.set(key, value);
  }

  const success = params.get("success") === "true";
  const config = getPaymobConfig();
  if (config && hmacMatches(config.hmacSecret, redirectHmacString(params), params.get("hmac"))) {
    try {
      await applyTransaction(
        {
          transactionId: Number(params.get("id")),
          amountCents: Number(params.get("amount_cents")),
          specialReference: params.get("merchant_order_id"),
          success,
          pending: params.get("pending") === "true",
        },
        { type: "REDIRECT", query: Object.fromEntries(params) },
      );
    } catch (error) {
      console.error("paymob return: couldn't apply the result", error);
    }
  }

  redirect(`/settings/subscription?payment=${success ? "success" : "failed"}`);
}
