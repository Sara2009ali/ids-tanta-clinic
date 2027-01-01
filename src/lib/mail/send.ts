import "server-only";

/**
 * Email through Resend (https://resend.com/docs/api-reference/emails/send-email).
 * Off until both values are set in the deployment environment:
 * - RESEND_API_KEY
 * - DENTRA_MAIL_FROM: a sender on a domain verified at Resend, e.g. "Dentra <no-reply@example.com>"
 */
function mailConfig(): { apiKey: string; from: string } | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.DENTRA_MAIL_FROM?.trim();
  return apiKey && from ? { apiKey, from } : null;
}

export function isMailConfigured(): boolean {
  return mailConfig() !== null;
}

/**
 * New clinics confirm their email with a code. A switch of its own, turned on
 * after a real email has arrived, so a mail problem can't block sign-up.
 */
export function isEmailConfirmationOn(): boolean {
  return process.env.DENTRA_EMAIL_CONFIRMATION === "enabled" && isMailConfigured();
}

export interface Mail {
  subject: string;
  text: string;
  html: string;
}

/** True when the mail service accepted the message. Never throws, never logs the address or the contents. */
export async function sendMail(to: string, mail: Mail): Promise<boolean> {
  const config = mailConfig();
  if (!config) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: config.from, to: [to], ...mail }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) console.error(`[mail] refused with status ${response.status}`);
    return response.ok;
  } catch (error) {
    console.error("[mail] couldn't reach the mail service", error instanceof Error ? error.name : error);
    return false;
  }
}
