/** Accounts one network may try to create per hour. Generous, because phones on one carrier share an address. */
export const MAX_SIGNUPS_PER_IP_PER_HOUR = 10;

/** New clinics accepted per day from everyone together: far above real demand, but it caps a flood. */
export const MAX_NEW_CLINICS_PER_DAY = 50;

/** Allows `max` uses of a key per window, then refuses it until the window passes. */
export function createRateLimiter(max: number, windowMs: number) {
  const uses = new Map<string, number[]>();
  return {
    /** Records a use; false when the key has none left. */
    take(key: string, now: number): boolean {
      for (const [other, times] of uses) {
        if (now - times[times.length - 1] >= windowMs) uses.delete(other);
      }
      const recent = (uses.get(key) ?? []).filter((at) => now - at < windowMs);
      if (recent.length >= max) return false;
      uses.set(key, [...recent, now]);
      return true;
    },
    clear(key: string) {
      uses.delete(key);
    },
  };
}

/** The visitor's address from x-forwarded-for (first entry), or null when the proxy didn't send one. */
export function clientIp(forwardedFor: string | null): string | null {
  return forwardedFor?.split(",")[0].trim() || null;
}
