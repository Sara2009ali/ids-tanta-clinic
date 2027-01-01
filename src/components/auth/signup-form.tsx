"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { signUpClinic, type SignUpActionState } from "@/lib/onboarding/actions";
import { CLINIC_TIMEZONE_OPTIONS } from "@/lib/onboarding/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CodeField } from "@/components/auth/code-field";
import { useTranslation, useTx } from "@/components/locale-provider";
import { useTimezoneLabels } from "@/components/clinic/use-timezone-labels";

const initialState: SignUpActionState = {};

export function SignUpForm() {
  const zones = useTimezoneLabels();
  const dict = useTranslation().onboarding.signup;
  const [state, formAction, pending] = useActionState(signUpClinic, initialState);
  const fieldErrors = state.fieldErrors ?? {};
  const values = state.values;
  const tx = useTx();
  // The details typed, kept in memory only, to send again with the emailed code.
  const [details, setDetails] = useState<FormData | null>(null);
  const [editing, setEditing] = useState(false);

  function submitDetails(formData: FormData) {
    setDetails(formData);
    setEditing(false);
    formAction(formData);
  }

  function resend(extra: Record<string, string>) {
    if (!details) return;
    const next = new FormData();
    details.forEach((value, key) => next.set(key, value));
    for (const [key, value] of Object.entries(extra)) next.set(key, value);
    startTransition(() => formAction(next));
  }

  if (state.codeRequestId && details && !editing) {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const code = String(new FormData(event.currentTarget).get("code") ?? "");
          resend({ code, code_request_id: state.codeRequestId ?? "" });
        }}
        className="space-y-5"
      >
        <p className="text-sm text-muted-foreground" role="status">
          {tx("We sent an email to {email}. Enter the code in it to create your clinic. Look in the spam folder too.", {
            email: values?.email ?? "",
          })}
        </p>
        <CodeField invalid={!!state.error} />
        {state.error && (
          <p className="text-sm text-destructive" role="alert">
            {state.error}
          </p>
        )}
        <Button type="submit" size="lg" className="mt-1 w-full" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          {dict.submit}
        </Button>
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
          <button
            type="button"
            disabled={pending}
            onClick={() => resend({ code_request_id: state.codeRequestId ?? "" })}
            className="underline underline-offset-2"
          >
            {tx("Send a new code")}
          </button>
          <button type="button" disabled={pending} onClick={() => setEditing(true)} className="underline underline-offset-2">
            {tx("Change the email")}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form action={submitDetails} className="space-y-5">
      {/* Not for people: automated sign-ups fill every field, and are refused for it. */}
      <div className="hidden" aria-hidden="true">
        <input name="fax_number" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <FormField label={dict.clinicNameLabel} htmlFor="clinic_name" required error={fieldErrors.clinic_name}>
        <Input
          id="clinic_name"
          name="clinic_name"
          placeholder={dict.clinicNamePlaceholder}
          required
          autoFocus
          defaultValue={values?.clinic_name}
          aria-invalid={!!fieldErrors.clinic_name}
        />
      </FormField>

      <FormField label={dict.addressLabel} htmlFor="address" error={fieldErrors.address}>
        <Input id="address" name="address" defaultValue={values?.address} placeholder={dict.addressPlaceholder} aria-invalid={!!fieldErrors.address} />
      </FormField>

      <FormField label={dict.timezoneLabel} htmlFor="timezone" error={fieldErrors.timezone}>
        <Select key={values?.timezone} name="timezone" items={zones} defaultValue={values?.timezone || "Africa/Cairo"}>
          <SelectTrigger id="timezone" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CLINIC_TIMEZONE_OPTIONS.map((tz) => (
              <SelectItem key={tz} value={tz}>
                {zones[tz]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>

      <FormField label={dict.fullNameLabel} htmlFor="full_name" required error={fieldErrors.full_name}>
        <Input id="full_name" name="full_name" defaultValue={values?.full_name} placeholder={dict.fullNamePlaceholder} required aria-invalid={!!fieldErrors.full_name} />
      </FormField>

      <FormField label={dict.emailLabel} htmlFor="email" required error={fieldErrors.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder={dict.emailPlaceholder}
          defaultValue={values?.email}
          required
          aria-invalid={!!fieldErrors.email}
        />
      </FormField>

      <FormField label={dict.passwordLabel} htmlFor="password" required error={fieldErrors.password}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required aria-invalid={!!fieldErrors.password} />
      </FormField>

      <FormField label={dict.confirmPasswordLabel} htmlFor="confirm_password" required error={fieldErrors.confirm_password}>
        <Input
          id="confirm_password"
          name="confirm_password"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={!!fieldErrors.confirm_password}
        />
      </FormField>

      {state.error && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}

      <Button type="submit" size="lg" className="mt-1 w-full" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />}
        {dict.submit}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        {dict.haveAccount} <Link href="/login" className="text-foreground underline underline-offset-2">{dict.signIn}</Link>
      </p>
    </form>
  );
}
