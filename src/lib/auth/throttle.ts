import "server-only";

import { randomUUID, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { authHash, normalizeEmail } from "@/lib/auth/codes";
import { createRateLimiter } from "@/lib/onboarding/signup-limits";

const WINDOW_SECONDS = 15 * 60;

/** Sign-in tries per 15 minutes. */
export const SIGN_IN_LIMITS = {
  /** One account from one network. */
  accountFromNetwork: 8,
  /** One account from anywhere: stops guessing spread over many addresses. */
  account: 30,
  /** One network across accounts. Generous: a whole clinic shares an address. */
  network: 60,
  /** One account from a browser that has signed in to it before. */
  knownBrowser: 10,
} as const;

/** Used when the database can't count (or 0052 isn't applied yet): per server process, but never nothing. */
const memory = new Map<string, ReturnType<typeof createRateLimiter>>();
function memoryLimiter(max: number, seconds: number) {
  const id = `${max}/${seconds}`;
  let limiter = memory.get(id);
  if (!limiter) memory.set(id, (limiter = createRateLimiter(max, seconds * 1000)));
  return limiter;
}

/** Counts one use; false once the key has passed `max` in the window. */
export async function takeLimit(keyParts: string[], max: number, seconds: number): Promise<boolean> {
  const key = authHash("limit", ...keyParts);
  const inMemory = memoryLimiter(max, seconds).take(key, Date.now());
  try {
    const { data, error } = await createAdminClient().rpc("take_auth_limit", {
      p_key_hash: key,
      p_max: max,
      p_window_seconds: seconds,
    });
    if (error) throw error;
    return data && inMemory;
  } catch (error) {
    console.error("[throttle] counting in memory only", (error as { code?: string }).code ?? "unreachable");
    return inMemory;
  }
}

/** Cookie a browser gets after signing in, so strangers' wrong guesses can't lock the owner out of it. */
export const KNOWN_BROWSER_COOKIE = "dentra-known-browser";

export function knownBrowserValue(email: string, id: string = randomUUID()): string {
  return `${id}.${authHash("browser", normalizeEmail(email), id)}`;
}

function knownBrowserId(email: string, cookie: string | undefined): string | null {
  const [id, signature] = (cookie ?? "").split(".");
  if (!id || !signature) return null;
  const expected = Buffer.from(authHash("browser", normalizeEmail(email), id));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}

export interface SignInGate {
  allowed: boolean;
  /** Forget the counted tries after a correct password. */
  clear: () => Promise<void>;
}

export async function gateSignIn(email: string, ip: string | null, cookie: string | undefined): Promise<SignInGate> {
  const account = normalizeEmail(email);
  const browser = knownBrowserId(account, cookie);
  const limits: [string[], number][] = browser
    ? [[["browser", account, browser], SIGN_IN_LIMITS.knownBrowser]]
    : [
        [["account-network", account, ip ?? "unknown"], SIGN_IN_LIMITS.accountFromNetwork],
        [["account", account], SIGN_IN_LIMITS.account],
      ];
  const checks = limits.map(([parts, max]) => takeLimit(parts, max, WINDOW_SECONDS));
  if (!browser && ip) checks.push(takeLimit(["network", ip], SIGN_IN_LIMITS.network, WINDOW_SECONDS));
  const allowed = (await Promise.all(checks)).every(Boolean);

  return {
    allowed,
    async clear() {
      const keys = limits.map(([parts, max]) => {
        const key = authHash("limit", ...parts);
        memoryLimiter(max, WINDOW_SECONDS).clear(key);
        return key;
      });
      try {
        await createAdminClient().rpc("clear_auth_limits", { p_key_hashes: keys });
      } catch {
        // The count runs out by itself.
      }
    },
  };
}
