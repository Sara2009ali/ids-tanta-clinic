/** Shorter codes are treated as not set: they could be guessed. */
export const MIN_SIGNUP_CODE_LENGTH = 10;

const normalize = (value: string) => value.trim().toLowerCase();

/** The configured code, or null (sign-up closed) when it's missing or too short. */
export function parseSignUpCode(value: string | undefined): string | null {
  const code = normalize(value ?? "");
  return code.length >= MIN_SIGNUP_CODE_LENGTH ? code : null;
}

/** Case and surrounding spaces don't matter (codes get typed from a phone); the comparison takes the same time wherever they differ. */
export function signUpCodeMatches(expected: string, given: string): boolean {
  const a = normalize(expected);
  const b = normalize(given);
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/** Stops accepting codes for a while after too many wrong ones, from anyone. */
export function createAttemptLimiter(maxFailures: number, windowMs: number) {
  let failures: number[] = [];
  return {
    blocked(now: number) {
      failures = failures.filter((at) => now - at < windowMs);
      return failures.length >= maxFailures;
    },
    fail(now: number) {
      failures.push(now);
    },
  };
}
