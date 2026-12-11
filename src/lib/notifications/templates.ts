import { enumLabels } from "@/lib/i18n/enum-labels";
import { intlLocale } from "@/lib/i18n/format";
import { msg, type Tx } from "@/lib/i18n/ui-text";

/**
 * Notification rows store their title/body as plain English text (the
 * database has no params column), so the wording lives here once:
 * builders fill these templates to write the row, and the UI parses the
 * stored body back into its values to show it in the viewer's language.
 * Change a template and old rows stop matching, so add a new one instead.
 */
export interface NotificationTemplate {
  title: string;
  body: string;
  actionLabel?: string;
}

export const NOTIFICATION_TEMPLATES = {
  "recalls.auto_created": {
    title: msg("New recall created"),
    body: msg("A follow-up recall was scheduled after a {procedureName} treatment, due {dueDate}."),
    actionLabel: msg("View recalls"),
  },
  "staff.invited": {
    title: msg("New staff member invited"),
    body: msg("{fullName} was invited to join as {role}."),
    actionLabel: msg("View staff"),
  },
  "appointments.reminder": {
    title: msg("Upcoming appointment reminder"),
    body: msg("{patientName} has an appointment on {scheduledStartLabel}."),
    actionLabel: msg("View appointments"),
  },
  "inventory.low_stock": {
    title: msg("Low stock"),
    body: msg("{productName} is at {stockLevel}, at or below its reorder threshold of {reorderThreshold}."),
    actionLabel: msg("View inventory"),
  },
  "billing.installment_overdue": {
    title: msg("Installment overdue"),
    body: msg("{patientName}: installment {sequence} of invoice {invoiceNumber} was due {dueDate}; {remainingLabel} is still unpaid."),
    actionLabel: msg("View invoice"),
  },
  // Written by the record_doctor_earnings trigger (0016_notifications.sql), not by TypeScript.
  "compensation.rule_missing": {
    title: msg("Missing compensation rule"),
    body: msg("A payment was recorded for Dr. {doctorName} with no matching compensation rate. Add a rule to resolve it."),
    actionLabel: msg("Set a rule"),
  },
} satisfies Record<string, NotificationTemplate>;

export type NotificationTemplateSource = keyof typeof NOTIFICATION_TEMPLATES;

/** English text for storing in the row. */
export function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** Reverses fillTemplate: the values a stored English body was built from, or null if it doesn't match. */
export function parseTemplate(template: string, text: string): Record<string, string> | null {
  const keys: string[] = [];
  const pattern = template
    .split(/(\{\w+\})/)
    .map((part) => {
      const key = /^\{(\w+)\}$/.exec(part)?.[1];
      if (key) {
        keys.push(key);
        return "(.+?)";
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("");
  const match = new RegExp(`^${pattern}$`, "s").exec(text);
  if (!match) return null;
  return Object.fromEntries(keys.map((key, i) => [key, match[i + 1]]));
}

const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The reminder job stores its time as en-US "Dec 12, 10:00 AM"; re-show it in the viewer's language. */
function relocalizeReminderTime(label: string, tx: Tx): string {
  if (tx.locale === "en") return label;
  const m = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{1,2}):(\d{2})\s?(AM|PM)$/.exec(label);
  const month = m ? EN_MONTHS.indexOf(m[1]) : -1;
  if (!m || month < 0) return label;
  const hour = (Number(m[3]) % 12) + (m[5] === "PM" ? 12 : 0);
  const date = new Date(2000, month, Number(m[2]), hour, Number(m[4]));
  return new Intl.DateTimeFormat(intlLocale(tx.locale), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

function localizeValues(source: NotificationTemplateSource, values: Record<string, string>, tx: Tx): Record<string, string> {
  const out = { ...values };
  if (source === "staff.invited") {
    const roles = enumLabels(tx.locale).staffRole as Record<string, string>;
    out.role = roles[values.role] ?? values.role;
  }
  if (source === "appointments.reminder") {
    out.scheduledStartLabel = relocalizeReminderTime(values.scheduledStartLabel, tx);
    if (values.patientName === "A patient") out.patientName = tx("A patient");
  }
  if (source === "compensation.rule_missing" && values.doctorName === "Unknown") out.doctorName = tx("Unknown");
  return out;
}

/** Title and body of a stored notification, in the viewer's language. */
export function localizeNotification(
  notification: { source: string; title: string; body: string | null },
  tx: Tx,
): { title: string; body: string | null } {
  if (!(notification.source in NOTIFICATION_TEMPLATES)) return { title: notification.title, body: notification.body };
  const source = notification.source as NotificationTemplateSource;
  const template: NotificationTemplate = NOTIFICATION_TEMPLATES[source];
  const title = notification.title === template.title ? tx(template.title) : notification.title;
  if (!notification.body) return { title, body: notification.body };
  const values = parseTemplate(template.body, notification.body);
  if (!values) return { title, body: notification.body };
  return { title, body: tx(template.body, localizeValues(source, values, tx)) };
}
