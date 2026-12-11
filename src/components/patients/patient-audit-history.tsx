import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AuditLogEntry } from "@/types/domain";
import { humanizeAuditAction } from "@/components/patients/patient-timeline";
import { EmptyState } from "@/components/ui/empty-state";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/types";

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

export async function PatientAuditHistory({ auditEntries }: { auditEntries: AuditLogEntry[] }) {
  const tx = await getTx();
  if (auditEntries.length === 0) {
    return (
      <EmptyState title={tx("No audit history recorded for this patient yet.")} />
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
              <TableCell className="font-medium">{humanizeAuditAction(entry.action, tx)}</TableCell>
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
