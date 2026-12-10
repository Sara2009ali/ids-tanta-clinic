/**
 * True if a Supabase Auth Admin API error indicates the email is already
 * registered — shared by every flow that creates or invites an auth.users
 * identity (doctors, staff, clinic sign-up), so "this email is already in
 * use" is detected the same way everywhere instead of drifting per module.
 */
export function isDuplicateAuthError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === "email_exists") return true;
  return /already been registered|already exists/i.test(error.message ?? "");
}

export type SignInFailure = "invalid_credentials" | "rate_limited" | "unavailable";

/**
 * Classifies a failed signInWithPassword so the login screen only says
 * "wrong email or password" when that is actually what happened. When the
 * auth service is unreachable (paused project, DNS failure, 5xx) the user
 * must see "service unavailable", not be told to retype a correct password.
 */
export function classifySignInError(
  error: { code?: string; status?: number; name?: string } | null | undefined,
): SignInFailure {
  if (!error) return "unavailable";
  if (error.code === "invalid_credentials") return "invalid_credentials";
  if (error.status === 429 || error.code === "over_request_rate_limit") return "rate_limited";
  if (error.name === "AuthRetryableFetchError") return "unavailable";
  if (error.status === undefined || error.status === 0 || error.status >= 500) return "unavailable";
  return "invalid_credentials";
}
