"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { checkCode, findLoginUser, issueCode, type CodeAttempt } from "@/lib/auth/codes";
import { takeLimit } from "@/lib/auth/throttle";
import { getDemoConfig } from "@/lib/demo/config";
import { getLocale, getTx } from "@/lib/i18n/server";
import { tr } from "@/lib/i18n/server-messages";
import { isMailConfigured, sendMail } from "@/lib/mail/send";
import { passwordResetMail } from "@/lib/mail/templates";
import { clientIp } from "@/lib/onboarding/signup-limits";
import { validateNewPassword } from "@/lib/settings/password";
import { createAdminClient } from "@/lib/supabase/admin";

const RESETS_PER_NETWORK_PER_HOUR = 20;
const unavailable = () => tr("We can't do this right now. Please try again in a few minutes.");

export type RequestCodeResult = { ok: true; requestId: string } | { ok: false; error: string };
export type ResetResult = { ok: true } | { ok: false; error: string; startAgain?: boolean };

/**
 * Step 1: email a code. The answer is the same, and takes as long, whether or
 * not the email has an account: the lookup and the email happen afterwards.
 */
export async function requestResetCode(email: string): Promise<RequestCodeResult> {
  const parsed = z.string().trim().max(150).pipe(z.email()).safeParse(email);
  if (!parsed.success) return { ok: false, error: await tr("Enter a valid email address") };
  if (!isMailConfigured()) return { ok: false, error: await unavailable() };

  const ip = clientIp((await headers()).get("x-forwarded-for"));
  if (ip && !(await takeLimit(["reset-network", ip], RESETS_PER_NETWORK_PER_HOUR, 60 * 60))) {
    return { ok: false, error: await tr("Too many tries. Wait an hour and try again.") };
  }

  const issued = await issueCode("password_reset", parsed.data);
  if (issued.status === "limited") {
    return { ok: false, error: await tr("You asked for several codes. Use the last one we sent, or wait a while and try again.") };
  }
  if (issued.status !== "issued") return { ok: false, error: await unavailable() };
  const { code, requestId } = issued;

  const [tx, locale] = await Promise.all([getTx(), getLocale()]);
  after(async () => {
    try {
      const userId = await findLoginUser(parsed.data);
      if (!userId || userId === getDemoConfig()?.userId) return;
      await sendMail(parsed.data, passwordResetMail(tx, locale, code));
    } catch (error) {
      console.error("[reset] couldn't send the code", error);
    }
  });
  return { ok: true, requestId };
}

/** Step 2: is the code right? It stays usable for step 3. */
export async function verifyResetCode(attempt: CodeAttempt): Promise<ResetResult> {
  const result = await checkCode("password_reset", attempt, false);
  if (result === "ok") return { ok: true };
  return {
    ok: false,
    error: result === "wrong" ? await tr("That code is wrong or has expired. Check it, or ask for a new one.") : await unavailable(),
  };
}

/** Step 3: use the code up and set the new password. */
export async function setPasswordWithCode(attempt: CodeAttempt, password: string, confirmPassword: string): Promise<ResetResult> {
  const validation = validateNewPassword(password, confirmPassword);
  if (!validation.ok) {
    return { ok: false, error: await tr(validation.reason === "too_short" ? "Use at least 8 characters" : "Passwords don't match") };
  }
  const result = await checkCode("password_reset", attempt, true);
  if (result === "unavailable") return { ok: false, error: await unavailable() };
  if (result === "wrong") {
    return { ok: false, startAgain: true, error: await tr("That code is wrong or has expired. Check it, or ask for a new one.") };
  }

  try {
    const userId = await findLoginUser(attempt.email);
    if (!userId || userId === getDemoConfig()?.userId) throw new Error("no account for a used code");
    const { error } = await createAdminClient().auth.admin.updateUserById(userId, { password });
    if (error) throw error;
  } catch (error) {
    console.error("[reset] couldn't set the password", error);
    return { ok: false, startAgain: true, error: await tr("Couldn't change your password. Please ask for a new code and try again.") };
  }
  return { ok: true };
}
