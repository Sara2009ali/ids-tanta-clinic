import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/components/auth/signup-form";
import { getLocale, getDictionary } from "@/lib/i18n/server";
import { isSignUpOpen } from "@/lib/onboarding/signup-mode";
import { typography } from "@/lib/typography";
import { getTx } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getTx();
  return { title: tx("Create your clinic — Dentra") };
}

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams;
  const dict = getDictionary(await getLocale()).onboarding.signup;

  if (!isSignUpOpen()) {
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
      <SignUpForm code={typeof code === "string" ? code : ""} />
    </div>
  );
}
