"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getLocale, getDictionary } from "@/lib/i18n/server";
import { classifySignInError } from "@/lib/auth/errors";
import { gateSignIn, KNOWN_BROWSER_COOKIE, knownBrowserValue } from "@/lib/auth/throttle";
import { clientIp } from "@/lib/onboarding/signup-limits";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDemoConfig } from "@/lib/demo/config";
import { tr } from "@/lib/i18n/server-messages";

export interface LoginFormState {
  error?: string;
}

export async function login(
  _prevState: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const email = formData.get("email");
  const password = formData.get("password");
  const dict = getDictionary(await getLocale()).auth.login;

  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return { error: dict.missingFields };
  }

  const [headerList, store] = await Promise.all([headers(), cookies()]);
  const gate = await gateSignIn(
    email,
    clientIp(headerList.get("x-forwarded-for")),
    store.get(KNOWN_BROWSER_COOKIE)?.value,
  );
  if (!gate.allowed) return { error: dict.tooManyAttempts };

  let error: Parameters<typeof classifySignInError>[0];
  try {
    const supabase = await createClient();
    ({ error } = await supabase.auth.signInWithPassword({ email, password }));
  } catch (thrown) {
    console.error("[login] sign-in request failed", thrown);
    return { error: dict.serviceUnavailable };
  }

  if (error) {
    const failure = classifySignInError(error);
    if (failure === "unavailable") {
      console.error("[login] auth service unavailable", error);
      return { error: dict.serviceUnavailable };
    }
    return { error: failure === "rate_limited" ? dict.tooManyAttempts : dict.invalidCredentials };
  }

  await gate.clear();
  store.set(KNOWN_BROWSER_COOKIE, knownBrowserValue(email), {
    path: "/login",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });

  redirect("/dashboard");
}

export interface DemoFormState {
  error?: string;
}

/**
 * Opens the demo clinic without a password: the server makes a one-time
 * sign-in token for the demo account (no email is sent) and redeems it
 * straight away into this browser's session. The account's password is
 * random and never stored, so no one can sign in to it any other way.
 */
export async function startDemo(): Promise<DemoFormState> {
  const config = getDemoConfig();
  if (!config) return { error: await tr("The demo isn't available right now.") };

  try {
    const admin = createAdminClient();
    const { data: userRes, error: userError } = await admin.auth.admin.getUserById(config.userId);
    const email = userRes?.user?.email;
    if (userError || !email) throw userError ?? new Error("demo account has no email");

    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = link?.properties?.hashed_token;
    if (linkError || !tokenHash) throw linkError ?? new Error("no demo token");

    const supabase = await createClient();
    const { error: verifyError } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash });
    if (verifyError) throw verifyError;
  } catch (thrown) {
    console.error("[demo] couldn't open the demo clinic", thrown);
    return { error: await tr("The demo isn't available right now.") };
  }

  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
