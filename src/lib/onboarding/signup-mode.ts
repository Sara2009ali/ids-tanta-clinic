import "server-only";

import { parseSignUpCode } from "@/lib/onboarding/signup-code";

/**
 * The code a new clinic needs to create its account on /signup, from
 * DENTRA_SIGNUP_CODE. Unset (the default) means sign-up is closed.
 *
 * Why a code: the account is created without confirming the email address,
 * so a form open to everyone would let anyone make unlimited clinics under
 * other people's addresses. The code goes only to clinics Dentra has
 * talked to; changing it stops the old one.
 *
 * The signup page, the login page's link and (authoritatively) the
 * signUpClinic() action all go through here.
 */
export function getSignUpCode(): string | null {
  return parseSignUpCode(process.env.DENTRA_SIGNUP_CODE);
}

export function isSignUpOpen(): boolean {
  return getSignUpCode() !== null;
}
