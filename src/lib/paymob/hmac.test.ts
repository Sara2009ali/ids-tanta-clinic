import { describe, expect, it } from "vitest";
import { hmacMatches, hmacSha512, redirectHmacString, subscriptionHmacString, transactionHmacString } from "@/lib/paymob/hmac";

// The sample transaction from Paymob's "HMAC transaction callback" page, and
// the concatenated string that page shows for it.
const SAMPLE_OBJ = {
  amount_cents: 100000,
  created_at: "2024-06-13T11:33:44.592345",
  currency: "EGP",
  error_occured: false,
  has_parent_transaction: false,
  id: 192036465,
  integration_id: 4097558,
  is_3d_secure: true,
  is_auth: false,
  is_capture: false,
  is_refunded: false,
  is_standalone_payment: true,
  is_voided: false,
  order: { id: 217503754, merchant_order_id: "dentra-x" },
  owner: 302852,
  pending: false,
  source_data: { pan: "2346", sub_type: "MasterCard", type: "card" },
  success: true,
};
const SAMPLE_STRING =
  "1000002024-06-13T11:33:44.592345EGPfalsefalse1920364654097558truefalsefalsefalsetruefalse217503754302852false2346MasterCardcardtrue";

describe("paymob hmac", () => {
  it("builds the transaction string in Paymob's documented order", () => {
    expect(transactionHmacString(SAMPLE_OBJ)).toBe(SAMPLE_STRING);
  });

  it("builds the same string from the redirect's query parameters", () => {
    const params = new URLSearchParams({
      amount_cents: "100000",
      created_at: "2024-06-13T11:33:44.592345",
      currency: "EGP",
      error_occured: "false",
      has_parent_transaction: "false",
      id: "192036465",
      integration_id: "4097558",
      is_3d_secure: "true",
      is_auth: "false",
      is_capture: "false",
      is_refunded: "false",
      is_standalone_payment: "true",
      is_voided: "false",
      order_id: "217503754",
      owner: "302852",
      pending: "false",
      "source_data.pan": "2346",
      "source_data.sub_type": "MasterCard",
      "source_data.type": "card",
      success: "true",
      hmac: "ignored",
    });
    expect(redirectHmacString(params)).toBe(SAMPLE_STRING);
  });

  it("uses `${trigger}for${id}` for subscription callbacks", () => {
    expect(subscriptionHmacString("suspended", 1264)).toBe("suspendedfor1264");
  });

  it("accepts only the matching signature", () => {
    const signature = hmacSha512("secret", SAMPLE_STRING);
    expect(signature).toMatch(/^[0-9a-f]{128}$/);
    expect(hmacMatches("secret", SAMPLE_STRING, signature)).toBe(true);
    expect(hmacMatches("secret", SAMPLE_STRING, signature.toUpperCase())).toBe(true);
    expect(hmacMatches("other", SAMPLE_STRING, signature)).toBe(false);
    expect(hmacMatches("secret", `${SAMPLE_STRING}x`, signature)).toBe(false);
    expect(hmacMatches("secret", SAMPLE_STRING, null)).toBe(false);
    expect(hmacMatches("", SAMPLE_STRING, signature)).toBe(false);
  });
});
