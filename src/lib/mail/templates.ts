import { msg, type Tx } from "@/lib/i18n/ui-text";
import type { Locale } from "@/lib/i18n/types";
import type { Mail } from "@/lib/mail/send";

function layout(locale: Locale, heading: string, lines: string[], code?: string): Pick<Mail, "text" | "html"> {
  const dir = locale === "ar" ? "rtl" : "ltr";
  const paragraphs = lines.map((line) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.6">${line}</p>`).join("");
  const codeBlock = code
    ? `<p dir="ltr" style="margin:20px 0;font-size:32px;font-weight:700;letter-spacing:8px;text-align:center">${code}</p>`
    : "";
  return {
    text: [heading, ...(code ? [code] : []), ...lines].join("\n\n"),
    html: `<!doctype html><html lang="${locale}" dir="${dir}"><body style="margin:0;padding:24px;background:#f5f3ec;color:#1d2b24;font-family:Arial,sans-serif"><div style="max-width:440px;margin:auto;padding:28px;background:#fff;border-top:4px solid #0f5a3c"><p style="margin:0 0 16px;font-size:20px;font-weight:700">${heading}</p>${codeBlock}${paragraphs}</div></body></html>`,
  };
}

export function passwordResetMail(tx: Tx, locale: Locale, code: string): Mail {
  return {
    subject: tx(msg("Your Dentra code: {code}"), { code }),
    ...layout(
      locale,
      tx(msg("Set a new password")),
      [
        tx(msg("Enter this code on the Dentra page. It works for 10 minutes.")),
        tx(msg("If you didn't ask for it, ignore this email. Your password stays the same.")),
        tx(msg("Don't share this code with anyone. Dentra will never ask you for it.")),
      ],
      code,
    ),
  };
}

export function signUpCodeMail(tx: Tx, locale: Locale, code: string): Mail {
  return {
    subject: tx(msg("Your Dentra code: {code}"), { code }),
    ...layout(
      locale,
      tx(msg("Confirm your email")),
      [
        tx(msg("Enter this code on the Dentra page. It works for 10 minutes.")),
        tx(msg("If you didn't create a clinic on Dentra, ignore this email.")),
      ],
      code,
    ),
  };
}

/** Sent instead of a code, so the sign-up page itself doesn't reveal who has an account. */
export function alreadyRegisteredMail(tx: Tx, locale: Locale): Mail {
  return {
    subject: tx(msg("You already have a Dentra account")),
    ...layout(locale, tx(msg("You already have a Dentra account")), [
      tx(msg("Someone tried to create a clinic with this email. If it was you, sign in instead, or choose “Forgot password?”.")),
      tx(msg("If it wasn't you, ignore this email.")),
    ]),
  };
}
