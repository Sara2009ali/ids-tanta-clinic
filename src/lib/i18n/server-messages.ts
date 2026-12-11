import "server-only";
import type { ZodError } from "zod";
import { getLocale } from "@/lib/i18n/server";
import { AR_SERVER_MESSAGES, translateServerMessage } from "@/lib/i18n/server-messages-catalog";

/**
 * Off until the frontend redesign switches whole screens to Arabic: most
 * screens are still English, and an Arabic error on an English screen reads
 * as a mix. The Arabic catalog stays complete (its test still runs), so
 * turning this on is a one-line change.
 */
const ARABIC_SERVER_MESSAGES_ENABLED = false;

async function serverMessageLocale() {
  return ARABIC_SERVER_MESSAGES_ENABLED ? getLocale() : "en";
}

/**
 * Server actions write their messages in English (the source text) and
 * return them through tr(), which gives the viewer's language. The Arabic
 * text lives in server-messages-catalog.ts, keyed by the English sentence;
 * server-messages-catalog.test.ts fails if any tr("...") literal or schema
 * message in the codebase has no Arabic entry.
 */
export async function tr(message: string): Promise<string>;
export async function tr(message: string | undefined): Promise<string | undefined>;
export async function tr(message: string | undefined): Promise<string | undefined> {
  if (message === undefined) return undefined;
  return translateServerMessage(await serverMessageLocale(), message);
}

/** First error per top-level field from a zod failure, in the viewer's language. */
export async function localizedFieldErrors(error: ZodError): Promise<Record<string, string>> {
  const locale = await serverMessageLocale();
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fieldErrors[key]) {
      fieldErrors[key] =
        locale === "ar" && !(issue.message in AR_SERVER_MESSAGES)
          ? AR_SERVER_MESSAGES["Invalid value"]
          : translateServerMessage(locale, issue.message);
    }
  }
  return fieldErrors;
}
