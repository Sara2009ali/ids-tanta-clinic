import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AuditLogEntry } from "@/types/domain";
import { EmptyState } from "@/components/ui/empty-state";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";
import { msg } from "@/lib/i18n/ui-text";
import { formatAuditChanges } from "@/lib/audit/format-changes";

const ACTION_LABELS: Record<string, string> = {
  "compensation.rule_set": msg("Rate set"),
  "compensation.rule_closed": msg("Rate closed"),
  "compensation.settlement_run": msg("Settlement run"),
  "compensation.entry_resolved": msg("Entry resolved"),
  "compensation.rule_missing": msg("Missing rate detected"),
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

export async function CompensationAuditHistory({ auditEntries }: { auditEntries: AuditLogEntry[] }) {
  const tx = await getTx();
  if (auditEntries.length === 0) {
    return (
      <EmptyState title={tx("No compensation activity recorded yet.")} />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-low ring-1 ring-border">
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
              <TableCell className="max-w-xs truncate text-muted-foreground" title={formatAuditChanges(entry.changes, tx)}>
                {formatAuditChanges(entry.changes, tx)}
              </TableCell>
              <TableCell className="text-muted-foreground">{formatTimestamp(entry.created_at, tx.locale)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
