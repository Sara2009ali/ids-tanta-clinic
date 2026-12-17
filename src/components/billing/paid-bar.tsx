import type { InvoiceStatus } from "@/types/domain";
import { cn } from "@/lib/utils";

/** Share of an invoice that has been paid, 0–1, or null where a bar would mean nothing (drafts, cancelled, zero totals). */
export function paidShare(paid: number, total: number, status: InvoiceStatus): number | null {
  if (status === "draft" || status === "cancelled" || !(total > 0)) return null;
  return Math.min(1, Math.max(0, paid / total));
}

/**
 * A thin bar that grows to the paid share of an invoice: emerald while money
 * is still owed, gold once it is paid in full.
 */
export function PaidBar({ share, label, className }: { share: number | null; label?: string; className?: string }) {
  if (share === null) return <span aria-hidden="true" className={className} />;
  return (
    <span className={cn("block", className)}>
      <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-muted">
        <span
          className={cn("bar-fill block h-full rounded-full", share >= 1 ? "bg-gold" : "bg-primary")}
          style={{ width: `${share * 100}%` }}
        />
      </span>
      {label && <span className="mt-1 block text-[11px] text-muted-foreground tabular-nums">{label}</span>}
    </span>
  );
}
