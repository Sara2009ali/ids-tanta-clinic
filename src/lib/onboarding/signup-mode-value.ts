/**
 * Pure parsing of the DENTRA_PUBLIC_SIGNUP flag, split from signup-mode.ts
 * (which is server-only and reads process.env) so the rule is unit-testable.
 * Only the exact, explicit value "enabled" opens sign-up — anything else
 * (unset, empty, "true", typos) fails closed.
 */
export function isPublicSignUpValue(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === "enabled";
}
