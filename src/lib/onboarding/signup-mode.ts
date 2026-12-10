import "server-only";

import { isPublicSignUpValue } from "@/lib/onboarding/signup-mode-value";

/**
 * Whether anyone on the internet may create a brand-new clinic through
 * /signup. Closed by default: signUpClinic() creates an auth user with
 * email_confirm: true and has no CAPTCHA or rate limiting yet, so an open
 * form lets anyone mint unlimited clinics under any email address,
 * including addresses they don't own. Until verification + abuse
 * protection exist, clinics are provisioned deliberately (pilot phase)
 * and the form is only opened on purpose by setting
 * DENTRA_PUBLIC_SIGNUP=enabled in the deployment environment.
 *
 * Read on the server only — the signup page, the login page's link, and
 * (authoritatively) the signUpClinic() action all call this, so hiding
 * the UI is never the only guard.
 */
export function isPublicSignUpEnabled(): boolean {
  return isPublicSignUpValue(process.env.DENTRA_PUBLIC_SIGNUP);
}
