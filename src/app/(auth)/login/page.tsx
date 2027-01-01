import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { DemoButton } from "@/components/auth/demo-button";
import { getDemoConfig } from "@/lib/demo/config";
import { isSignUpOpen } from "@/lib/onboarding/signup-mode";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import { typography } from "@/lib/typography";
import { getTx } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getTx();
  return { title: tx("Sign in — Dentra") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const [tx, { reset }] = await Promise.all([getTx(), searchParams]);
  const dict = getDictionary(await getLocale()).auth.login;

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className={typography.pageTitle}>{dict.pageTitle}</h1>
        <p className="text-sm text-muted-foreground">{dict.pageSubtitle}</p>
      </div>
      {reset === "done" && (
        <p className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm" role="status">
          {tx("Your new password is saved. Sign in with it now.")}
        </p>
      )}
      <LoginForm showSignUpLink={isSignUpOpen()} />
      {getDemoConfig() && <DemoButton />}
    </div>
  );
}
