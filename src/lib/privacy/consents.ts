import { msg } from "@/lib/i18n/ui-text";

/** Shared (client + server) consent vocabulary for patient_consents (0046). */
export const CONSENT_KINDS = ["data_processing", "messages"] as const;
export const CONSENT_METHODS = ["signed_form", "verbal", "electronic"] as const;
export const CONSENT_GIVERS = ["patient", "guardian"] as const;

export type ConsentKind = (typeof CONSENT_KINDS)[number];
export type ConsentMethod = (typeof CONSENT_METHODS)[number];
export type ConsentGiver = (typeof CONSENT_GIVERS)[number];

export const CONSENT_KIND_LABELS: Record<ConsentKind, { title: string; description: string }> = {
  data_processing: {
    title: msg("Saving health data"),
    description: msg("The patient agrees that the clinic keeps their personal details and medical history to treat them."),
  },
  messages: {
    title: msg("Messages"),
    description: msg("The patient agrees to receive appointment reminders and clinic messages by WhatsApp or SMS."),
  },
};

export const CONSENT_METHOD_LABELS: Record<ConsentMethod, string> = {
  signed_form: msg("Signed form"),
  verbal: msg("Verbally, in the clinic"),
  electronic: msg("Electronically"),
};

export const CONSENT_GIVER_LABELS: Record<ConsentGiver, string> = {
  patient: msg("The patient"),
  guardian: msg("Parent or guardian"),
};

export interface ConsentRecord {
  id: string;
  kind: ConsentKind;
  granted: boolean;
  method: ConsentMethod;
  givenBy: ConsentGiver;
  note: string | null;
  recordedAt: string;
  recordedBy: string | null;
}

/** The latest record per kind (history is newest first), or null if never asked. */
export function currentConsents(history: ConsentRecord[]): Record<ConsentKind, ConsentRecord | null> {
  const current: Record<ConsentKind, ConsentRecord | null> = { data_processing: null, messages: null };
  for (const record of history) {
    if (!current[record.kind]) current[record.kind] = record;
  }
  return current;
}
