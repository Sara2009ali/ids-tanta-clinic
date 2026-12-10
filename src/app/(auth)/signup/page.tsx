import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/components/auth/signup-form";
import { getLocale, getDictionary } from "@/lib/i18n/server";
import { isPublicSignUpEnabled } from "@/lib/onboarding/signup-mode";
import { typography } from "@/lib/typography";

export const metadata: Metadata = {
  title: "Create your clinic — Dentra",
};

export default async function SignUpPage() {
  const dict = getDictionary(await getLocale()).onboarding.signup;

  if (!isPublicSignUpEnabled()) {
    return (
      <div className="space-y-8">
        <div className="space-y-1.5">
          <h1 className={typography.pageTitle}>{dict.closedTitle}</h1>
          <p className="text-sm text-muted-foreground">{dict.closedBody}</p>
        </div>
        <p className="text-center text-sm text-muted-foreground">
          {dict.haveAccount}{" "}
          <Link href="/login" className="text-foreground underline underline-offset-2">
            {dict.signIn}
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className={typography.pageTitle}>{dict.pageTitle}</h1>
        <p className="text-sm text-muted-foreground">{dict.pageSubtitle}</p>
      </div>
      <SignUpForm />
    </div>
  );
}
