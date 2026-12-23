import "server-only";

/**
 * Any clinic can create its own account on /signup. Setting
 * DENTRA_PUBLIC_SIGNUP to "closed" stops that without a code change, for
 * example during an abuse wave. The signup page, the login page's link and
 * (authoritatively) the signUpClinic() action all go through here.
 */
export function isSignUpOpen(): boolean {
  return process.env.DENTRA_PUBLIC_SIGNUP?.trim().toLowerCase() !== "closed";
}
