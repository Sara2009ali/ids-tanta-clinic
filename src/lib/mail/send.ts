import "server-only";

import { createTransport } from "nodemailer";

/**
 * Email through Dentra's own mailbox at Hostinger. Off until both values are
 * set in the deployment environment:
 * - DENTRA_MAIL_USER: the mailbox's full address, which is also the sender
 * - DENTRA_MAIL_PASSWORD: the mailbox's password
 *
 * The free mailbox sends 100 messages a day.
 */
const SMTP_HOST = "smtp.hostinger.com";

function mailConfig(): { user: string; pass: string } | null {
  const user = process.env.DENTRA_MAIL_USER?.trim();
  const pass = process.env.DENTRA_MAIL_PASSWORD;
  return user && pass ? { user, pass } : null;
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
    const transport = createTransport({
      host: SMTP_HOST,
      port: 465,
      secure: true,
      auth: config,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    await transport.sendMail({ from: { name: "Dentra", address: config.user }, to, ...mail });
    return true;
  } catch (error) {
    // The code alone (EAUTH, ETIMEDOUT...): the full error can hold the address.
    console.error("[mail] couldn't send", (error as { code?: string }).code ?? "unknown");
    return false;
  }
}
