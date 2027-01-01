"use server";

import { localizedFieldErrors, tr } from "@/lib/i18n/server-messages";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaff } from "@/lib/auth/session";
import { isDuplicateAuthError } from "@/lib/auth/errors";
import { checkCode, findLoginUser, issueCode } from "@/lib/auth/codes";
import { getLocale, getTx } from "@/lib/i18n/server";
import { isEmailConfirmationOn, sendMail } from "@/lib/mail/send";
import { alreadyRegisteredMail, signUpCodeMail } from "@/lib/mail/templates";
import { isSignUpOpen } from "@/lib/onboarding/signup-mode";
import {
  clientIp,
  createRateLimiter,
  MAX_NEW_CLINICS_PER_DAY,
  MAX_SIGNUPS_PER_IP_PER_HOUR,
} from "@/lib/onboarding/signup-limits";
import {
  signUpFormSchema,
  signUpFormValuesFromFormData,
  generateClinicSlug,
  canSelfServeSignUp,
} from "@/lib/onboarding/schema";

export interface SignUpActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
  /** A code went to the email: nothing is created until it comes back with the same details. */
  codeRequestId?: string;
  /** What was typed, minus the passwords: React clears the form after each try. */
  values?: { clinic_name: string; address: string; timezone: string; full_name: string; email: string };
}

/** In memory, so per server process: a brake, with the daily cap below as the backstop. */
const signUpsByIp = createRateLimiter(MAX_SIGNUPS_PER_IP_PER_HOUR, 60 * 60 * 1000);

/**
 * Creates a brand-new clinic, its owner's login identity, and their admin
 * staff_profiles row in one action — the only application-level path that
 * can ever insert into `clinics` (there is no authenticated-user RLS policy
 * for it; only a SELECT policy exists, see 0001_phase1_foundation.sql). All
 * three writes use the service-role client for exactly that reason, the
 * same class of trusted, tightly-scoped bypass createDoctor() already uses
 * for auth.users. On any failure, everything created so far is rolled back,
 * mirroring createDoctor()'s compensating-delete pattern.
 *
 * Guarded by canSelfServeSignUp: a request from someone who already has a
 * staff_profiles row (any role, any clinic) is rejected before anything is
 * created — this flow is for provisioning a brand-new clinic only, never a
 * second clinic for an existing staff member.
 *
 * With email confirmation on (isEmailConfirmationOn), the first submit only
 * emails a code; the second, with the code, creates everything. A mistyped
 * address is therefore caught before an account exists.
 *
 * Open to everyone, so three quiet brakes hold back automated sign-ups: a field people never see, a limit per
 * network, and a daily cap on new clinics.
 */
export async function signUpClinic(_prevState: SignUpActionState, formData: FormData): Promise<SignUpActionState> {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return {
    ...(await createClinicAccount(formData)),
    values: {
      clinic_name: text("clinic_name"),
      address: text("address"),
      timezone: text("timezone"),
      full_name: text("full_name"),
      email: text("email"),
    },
  };
}

async function createClinicAccount(formData: FormData): Promise<SignUpActionState> {
  if (!isSignUpOpen()) {
    return { error: await tr("Sign-up is closed right now. Please contact us.") };
  }
  if (formData.get("fax_number")) {
    return { error: await tr("Couldn't create your account. Please try again.") };
  }

  const existingStaff = await getCurrentStaff();
  if (!canSelfServeSignUp(existingStaff)) {
    return { error: await tr("You're already part of a clinic. Sign out first to create a new one.") };
  }

  const parsed = signUpFormSchema.safeParse(signUpFormValuesFromFormData(formData));
  if (!parsed.success) {
    return { error: await tr("Please fix the highlighted fields."), fieldErrors: await localizedFieldErrors(parsed.error) };
  }
  const values = parsed.data;

  let admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    console.error("signUpClinic: admin client unavailable", error);
    return { error: await tr("Sign-up isn't configured in this environment yet. Please contact support.") };
  }

  const confirming = isEmailConfirmationOn();
  const code = formData.get("code");
  const codeRequestId = formData.get("code_request_id");
  const hasCode = confirming && typeof code === "string" && typeof codeRequestId === "string";

  // With a code the visitor was counted when asking for it.
  const ip = clientIp((await headers()).get("x-forwarded-for"));
  if (!hasCode && ip && !signUpsByIp.take(ip, Date.now())) {
    return { error: await tr("Too many tries. Wait an hour and try again.") };
  }
  const { count: newToday } = await admin
    .from("clinics")
    .select("id", { count: "exact", head: true })
    .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  if ((newToday ?? 0) >= MAX_NEW_CLINICS_PER_DAY) {
    console.error("signUpClinic: daily cap on new clinics reached");
    return { error: await tr("Sign-up is closed right now. Please contact us.") };
  }

  if (confirming && !hasCode) {
    // Asking again keeps the earlier code usable if a new one can't be sent.
    return { codeRequestId: typeof codeRequestId === "string" ? codeRequestId : undefined, ...(await sendSignUpCode(values.email)) };
  }
  if (hasCode) {
    const result = await checkCode("signup", { requestId: codeRequestId, email: values.email, code }, true);
    if (result !== "ok") {
      return {
        codeRequestId,
        error:
          result === "wrong"
            ? await tr("That code is wrong or has expired. Check it, or ask for a new one.")
            : await tr("We can't do this right now. Please try again in a few minutes."),
      };
    }
  }

  const desiredSlug = generateClinicSlug(values.clinic_name, []);
  const { data: collisions } = await admin.from("clinics").select("slug").ilike("slug", `${desiredSlug}%`);
  const slug = generateClinicSlug(
    values.clinic_name,
    (collisions ?? []).map((row) => row.slug),
  );

  const { data: createdUser, error: createUserError } = await admin.auth.admin.createUser({
    email: values.email,
    password: values.password,
    email_confirm: true,
  });

  if (createUserError || !createdUser?.user) {
    if (isDuplicateAuthError(createUserError)) {
      return { error: await tr("This email is already in use."), fieldErrors: { email: await tr("Already in use") } };
    }
    console.error("signUpClinic: auth user creation failed", createUserError);
    return { error: await tr("Couldn't create your account. Please try again.") };
  }

  const ownerId = createdUser.user.id;

  const { data: clinic, error: clinicError } = await admin
    .from("clinics")
    .insert({ name: values.clinic_name, slug, timezone: values.timezone, address: values.address ?? null })
    .select("id")
    .single();

  if (clinicError || !clinic) {
    console.error("signUpClinic: clinic insert failed", clinicError);
    await admin.auth.admin.deleteUser(ownerId);
    return { error: await tr("Couldn't create your clinic. Please try again.") };
  }

  const { error: staffError } = await admin.from("staff_profiles").insert({
    id: ownerId,
    clinic_id: clinic.id,
    full_name: values.full_name,
    role: "admin",
  });

  if (staffError) {
    console.error("signUpClinic: staff_profiles insert failed", staffError);
    await admin.from("clinics").delete().eq("id", clinic.id);
    await admin.auth.admin.deleteUser(ownerId);
    return { error: await tr("Couldn't finish setting up your account. Please try again.") };
  }

  const { error: auditError } = await admin.from("audit_log").insert({
    clinic_id: clinic.id,
    actor_id: ownerId,
    action: "clinic.created",
    entity_type: "clinic",
    entity_id: clinic.id,
  });
  if (auditError) {
    console.error("signUpClinic: audit log write failed", auditError);
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: values.email,
    password: values.password,
  });

  if (signInError) {
    console.error("signUpClinic: sign-in after creation failed", signInError);
    return { error: await tr("Your clinic was created. Please sign in to continue.") };
  }

  redirect("/dashboard");
}

/** Emails the code, or a "you already have an account" note; the page shows the same either way. */
async function sendSignUpCode(email: string): Promise<SignUpActionState> {
  const issued = await issueCode("signup", email);
  if (issued.status === "limited") {
    return { error: await tr("You asked for several codes. Use the last one we sent, or wait a while and try again.") };
  }
  if (issued.status === "issued") {
    try {
      const [tx, locale, existing] = await Promise.all([getTx(), getLocale(), findLoginUser(email)]);
      const mail = existing ? alreadyRegisteredMail(tx, locale) : signUpCodeMail(tx, locale, issued.code);
      if (await sendMail(email, mail)) return { codeRequestId: issued.requestId };
    } catch (error) {
      console.error("signUpClinic: couldn't send the code", error);
    }
  }
  return { error: await tr("We couldn't send the code to your email. Please try again in a few minutes.") };
}
