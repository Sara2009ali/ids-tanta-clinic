"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { requestResetCode, setPasswordWithCode, verifyResetCode } from "@/lib/auth/password-reset";
import { CodeField } from "@/components/auth/code-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { useTranslation, useTx } from "@/components/locale-provider";

type Step = "email" | "code" | "password";

/** Forgotten password in three short steps: email, the code we sent, a new password. */
export function ForgotPasswordForm() {
  const tx = useTx();
  const dict = useTranslation().auth.forgotPassword;
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [requestId, setRequestId] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function goTo(next: Step) {
    setError(null);
    setNotice(null);
    setStep(next);
  }

  function sendCode(resend: boolean) {
    setNotice(null);
    setError(null);
    startTransition(async () => {
      const result = await requestResetCode(email);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setRequestId(result.requestId);
      if (resend) setNotice(tx("We sent a new code. Use the newest one."));
      else goTo("code");
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (step === "email") {
      sendCode(false);
      return;
    }
    setError(null);
    startTransition(async () => {
      if (step === "code") {
        const typed = String(form.get("code") ?? "");
        const result = await verifyResetCode({ requestId, email, code: typed });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setCode(typed);
        goTo("password");
        return;
      }
      const result = await setPasswordWithCode(
        { requestId, email, code },
        String(form.get("password") ?? ""),
        String(form.get("confirm_password") ?? ""),
      );
      if (result.ok) {
        router.push("/login?reset=done");
        return;
      }
      if (result.startAgain) goTo("email");
      setError(result.error);
    });
  }

  const submitLabel = { email: tx("Send the code"), code: tx("Continue"), password: tx("Save the new password") }[step];

  return (
    <form key={step} onSubmit={submit} className="space-y-5">
      {step === "email" && (
        <FormField label={dict.emailLabel} htmlFor="email" required description={dict.pageSubtitle}>
          <Input
            id="email"
            name="email"
            type="email"
            dir="ltr"
            autoComplete="username"
            placeholder={dict.emailPlaceholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            aria-invalid={!!error}
          />
        </FormField>
      )}

      {step === "code" && (
        <>
          <p className="text-sm text-muted-foreground" role="status">
            {tx("If {email} has an account, a code is on its way. It works for 10 minutes. Look in the spam folder too.", { email })}
          </p>
          <CodeField invalid={!!error} />
        </>
      )}

      {step === "password" && (
        <>
          <FormField label={tx("New password")} htmlFor="password" required description={tx("At least 8 characters.")}>
            <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required autoFocus />
          </FormField>
          <FormField label={tx("Type it again")} htmlFor="confirm_password" required>
            <Input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" required />
          </FormField>
        </>
      )}

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="text-sm text-muted-foreground" role="status">
          {notice}
        </p>
      )}

      <Button type="submit" size="lg" className="mt-1 w-full" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />}
        {submitLabel}
      </Button>

      {step === "code" && (
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
          <button type="button" disabled={pending} onClick={() => sendCode(true)} className="text-foreground underline underline-offset-2">
            {tx("Send a new code")}
          </button>
          <button type="button" disabled={pending} onClick={() => goTo("email")} className="text-foreground underline underline-offset-2">
            {tx("Change the email")}
          </button>
        </div>
      )}

      <p className="text-center text-sm text-muted-foreground">
        <Link href="/login" className="text-foreground underline underline-offset-2">
          {dict.backToLogin}
        </Link>
      </p>
    </form>
  );
}
