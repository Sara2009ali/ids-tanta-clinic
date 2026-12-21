import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { DemoButton } from "@/components/auth/demo-button";
import { getDemoConfig } from "@/lib/demo/config";
import { isPublicSignUpEnabled } from "@/lib/onboarding/signup-mode";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import { typography } from "@/lib/typography";
import { getTx } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getTx();
  return { title: tx("Sign in — Dentra") };
}

export default async function LoginPage() {
  const dict = getDictionary(await getLocale()).auth.login;

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className={typography.pageTitle}>{dict.pageTitle}</h1>
        <p className="text-sm text-muted-foreground">{dict.pageSubtitle}</p>
      </div>
      <LoginForm showSignUpLink={isPublicSignUpEnabled()} />
      {getDemoConfig() && <DemoButton />}
    </div>
  );
}
