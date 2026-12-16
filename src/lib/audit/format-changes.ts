import { enumLabels } from "@/lib/i18n/enum-labels";
import { msg, type Tx } from "@/lib/i18n/ui-text";

/**
 * Turns an audit_log row's `changes` JSON into one readable line in the
 * viewer's language. Ids (uuids) mean nothing to a person, so they are
 * left out; unknown keys are skipped rather than shown as raw field names.
 */
const FIELD_LABELS: Record<string, string> = {
  amount: msg("Amount"),
  base_amount: msg("Base amount"),
  count: msg("Patients"),
  skipped: msg("Skipped"),
  due_date: msg("Due date"),
  effective_to: msg("Effective to"),
  fdi_number: msg("Tooth"),
  file_type: msg("File type"),
  from: msg("From"),
  to: msg("To"),
  full_name: msg("Full name"),
  installments: msg("Installments"),
  item_count: msg("Items"),
  method: msg("Method"),
  patient_number: msg("Patient number"),
  period_start: msg("Period start"),
  period_end: msg("Period end"),
  price: msg("Price"),
  procedure_name: msg("Procedure"),
  quantity: msg("Quantity"),
  rate: msg("Rate"),
  reason: msg("Reason"),
  role: msg("Role"),
  status: msg("Status"),
  tax_percent: msg("Tax %"),
  total: msg("Total"),
  type: msg("Type"),
};

function formatValue(key: string, value: unknown, tx: Tx): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (Array.isArray(value)) return String(value.length);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value !== "string") return null;
  const labels = enumLabels(tx.locale);
  if (key === "method") return labels.paymentMethod[value as keyof typeof labels.paymentMethod] ?? value;
  if (key === "type") return labels.compensationRuleType[value as keyof typeof labels.compensationRuleType] ?? value;
  if (key === "role") return labels.staffRole[value as keyof typeof labels.staffRole] ?? value;
  if (key === "status" || key === "from" || key === "to") {
    for (const map of Object.values(labels) as Record<string, string>[]) {
      if (value in map) return map[value];
    }
  }
  return value;
}

export function formatAuditChanges(changes: unknown, tx: Tx): string {
  if (!changes || typeof changes !== "object") return "—";
  const parts: string[] = [];
  for (const [key, value] of Object.entries(changes as Record<string, unknown>)) {
    if (key === "config" && value && typeof value === "object") {
      parts.push(formatAuditChanges(value, tx));
      continue;
    }
    const label = FIELD_LABELS[key];
    if (!label) continue;
    const shown = formatValue(key, value, tx);
    if (shown !== null) parts.push(`${tx(label)}: ${shown}`);
  }
  const line = parts.filter((p) => p && p !== "—").join(tx.locale === "ar" ? "، " : ", ");
  return line || "—";
}
