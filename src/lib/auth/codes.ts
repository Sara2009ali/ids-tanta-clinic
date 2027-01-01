import "server-only";

import { createHmac, randomInt } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

export type CodePurpose = "password_reset" | "signup";

/**
 * Hash with a server secret: a 6-digit code has only a million values, so a
 * plain hash would be undone in a moment.
 */
export function authHash(...parts: string[]): string {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is not configured");
  return createHmac("sha256", secret).update(JSON.stringify(["dentra-auth", ...parts])).digest("hex");
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

const emailHash = (email: string) => authHash("email", normalizeEmail(email));
const codeHash = (purpose: CodePurpose, email: string, code: string) => authHash("code", purpose, normalizeEmail(email), code);

export type IssuedCode = { status: "issued"; requestId: string; code: string } | { status: "limited" } | { status: "unavailable" };

/** Makes a code that lasts 10 minutes. The caller emails it. See migration 0052 for the limits. */
export async function issueCode(purpose: CodePurpose, email: string): Promise<IssuedCode> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  try {
    const { data, error } = await createAdminClient().rpc("issue_auth_code", {
      p_purpose: purpose,
      p_email_hash: emailHash(email),
      p_code_hash: codeHash(purpose, email, code),
    });
    if (error) throw error;
    return data ? { status: "issued", requestId: data, code } : { status: "limited" };
  } catch (error) {
    console.error("[codes] couldn't create a code", error);
    return { status: "unavailable" };
  }
}

/** Arabic keyboards type ٠-٩ (and ۰-۹); accept them, and spaces from copying. */
export function cleanCode(raw: string): string {
  return raw
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/\s/g, "");
}

export interface CodeAttempt {
  requestId: string;
  email: string;
  code: string;
}

export async function checkCode(purpose: CodePurpose, attempt: CodeAttempt, consume: boolean): Promise<"ok" | "wrong" | "unavailable"> {
  const code = cleanCode(attempt.code);
  if (!/^\d{6}$/.test(code) || !z.uuid().safeParse(attempt.requestId).success) return "wrong";
  try {
    const { data, error } = await createAdminClient().rpc("check_auth_code", {
      p_id: attempt.requestId,
      p_purpose: purpose,
      p_email_hash: emailHash(attempt.email),
      p_code_hash: codeHash(purpose, attempt.email, code),
      p_consume: consume,
    });
    if (error) throw error;
    return data ? "ok" : "wrong";
  } catch (error) {
    console.error("[codes] couldn't check a code", error);
    return "unavailable";
  }
}

/** The account that signs in with this email, or null. Throws when the database can't answer. */
export async function findLoginUser(email: string): Promise<string | null> {
  const { data, error } = await createAdminClient().rpc("find_login_user", { p_email: normalizeEmail(email) });
  if (error) throw error;
  return data ?? null;
}
