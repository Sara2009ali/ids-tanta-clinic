import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { buttonVariants } from "@/components/ui/button";
import { supportWhatsAppNumber } from "@/lib/assistant/guides";
import { getLocale, getDictionary } from "@/lib/i18n/server";
import { isMailConfigured } from "@/lib/mail/send";
import { typography } from "@/lib/typography";
import { getTx } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getTx();
  return { title: tx("Reset your password — Dentra") };
}

export default async function ForgotPasswordPage() {
  await connection();
  const dict = getDictionary(await getLocale()).auth.forgotPassword;
  const tx = await getTx();
  const canEmail = isMailConfigured();

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className={typography.pageTitle}>{dict.pageTitle}</h1>
      </div>
      {canEmail ? <ForgotPasswordForm /> : <NoEmailHelp backToLogin={dict.backToLogin} tx={tx} />}
    </div>
  );
}

/** Until Dentra can send email: what really gets someone back in, instead of promising a message that won't come. */
function NoEmailHelp({ backToLogin, tx }: { backToLogin: string; tx: Awaited<ReturnType<typeof getTx>> }) {
  const support = supportWhatsAppNumber(process.env.DENTRA_SUPPORT_WHATSAPP);
  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="font-medium">{tx("You work in a clinic")}</h2>
        <p className="text-sm text-muted-foreground">
          {tx("Ask your clinic's manager. They can give you a new temporary password from Settings, then Staff or Doctors.")}
        </p>
      </div>
      <div className="space-y-1.5">
        <h2 className="font-medium">{tx("You manage the clinic")}</h2>
        <p className="text-sm text-muted-foreground">
          {tx("Contact Dentra and we'll make sure it's you, then help you get back in.")}
        </p>
        {support && (
          <a href={`https://wa.me/${support}`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline" })}>
            {tx("Message us on WhatsApp")}
          </a>
        )}
      </div>
      <p className="text-center text-sm">
        <Link href="/login" className="text-foreground underline underline-offset-2">
          {backToLogin}
        </Link>
      </p>
    </div>
  );
}
