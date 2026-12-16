import "server-only";

/**
 * Paymob settings, all from the deployment environment. Until every value
 * is set, payments are simply off: the subscription page says so and no
 * request is ever sent to Paymob.
 *
 * - PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_API_KEY, PAYMOB_HMAC_SECRET:
 *   Paymob dashboard → Settings / Developers. Test keys while testing.
 * - PAYMOB_CARD_INTEGRATION_ID: the online card (3-D Secure) integration,
 *   used for the first payment that saves the card.
 * - PAYMOB_MOTO_INTEGRATION_ID: the MOTO integration Paymob uses for the
 *   automatic renewals (required by its subscription plans).
 * - DENTRA_APP_URL (optional): public address for callbacks; defaults to the
 *   Vercel production address.
 */
export interface PaymobConfig {
  secretKey: string;
  publicKey: string;
  apiKey: string;
  hmacSecret: string;
  cardIntegrationId: number;
  motoIntegrationId: number;
  appUrl: string;
}

export const PAYMOB_API_BASE = "https://accept.paymob.com";
export const PAYMOB_CHECKOUT_BASE = "https://eg.checkout.paymob.com";

export function appUrl(): string | null {
  const explicit = process.env.DENTRA_APP_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return vercel ? `https://${vercel}` : null;
}

export function getPaymobConfig(): PaymobConfig | null {
  const secretKey = process.env.PAYMOB_SECRET_KEY?.trim();
  const publicKey = process.env.PAYMOB_PUBLIC_KEY?.trim();
  const apiKey = process.env.PAYMOB_API_KEY?.trim();
  const hmacSecret = process.env.PAYMOB_HMAC_SECRET?.trim();
  const cardIntegrationId = Number(process.env.PAYMOB_CARD_INTEGRATION_ID);
  const motoIntegrationId = Number(process.env.PAYMOB_MOTO_INTEGRATION_ID);
  const url = appUrl();
  if (
    !secretKey ||
    !publicKey ||
    !apiKey ||
    !hmacSecret ||
    !Number.isInteger(cardIntegrationId) ||
    cardIntegrationId <= 0 ||
    !Number.isInteger(motoIntegrationId) ||
    motoIntegrationId <= 0 ||
    !url
  ) {
    return null;
  }
  return { secretKey, publicKey, apiKey, hmacSecret, cardIntegrationId, motoIntegrationId, appUrl: url };
}

/** Locking clinics whose subscription ended is a separate, deliberate switch. */
export function isBillingEnforced(): boolean {
  return process.env.DENTRA_BILLING_ENFORCED === "enabled";
}
