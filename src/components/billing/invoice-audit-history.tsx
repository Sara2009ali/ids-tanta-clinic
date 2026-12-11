import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AuditLogEntry } from "@/types/domain";
import { EmptyState } from "@/components/ui/empty-state";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";
import { msg } from "@/lib/i18n/ui-text";

const ACTION_LABELS: Record<string, string> = {
  "invoice.created": msg("Invoice created"),
  "invoice.updated": msg("Invoice edited"),
  "invoice.issued": msg("Invoice issued"),
  "invoice.cancelled": msg("Invoice cancelled"),
  "invoice.deleted": msg("Invoice deleted"),
  "payment.recorded": msg("Payment recorded"),
  "payment.voided": msg("Payment voided"),
  "payment.refunded": msg("Refund issued"),
};

function humanizeAction(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

function formatTimestamp(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(intlLocale(locale), {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function summarizeChanges(changes: AuditLogEntry["changes"]): string {
  if (!changes || typeof changes !== "object") return "—";
  const entries = Object.entries(changes as Record<string, unknown>);
  if (entries.length === 0) return "—";
  return entries.map(([key, value]) => `${key}: ${String(value)}`).join(", ");
}

export async function InvoiceAuditHistory({ auditEntries }: { auditEntries: AuditLogEntry[] }) {
  const tx = await getTx();
  if (auditEntries.length === 0) {
    return (
      <EmptyState title={tx("No audit history recorded for this invoice yet.")} />
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tx("Action")}</TableHead>
            <TableHead>{tx("Details")}</TableHead>
            <TableHead>{tx("Timestamp")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {auditEntries.map((entry) => (
            <TableRow key={entry.id}>
              <TableCell className="font-medium">{tx(humanizeAction(entry.action))}</TableCell>
              <TableCell className="max-w-xs truncate text-muted-foreground" title={summarizeChanges(entry.changes)}>
                {summarizeChanges(entry.changes)}
              </TableCell>
              <TableCell className="text-muted-foreground">{formatTimestamp(entry.created_at, tx.locale)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
