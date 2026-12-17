import { ProgressRing } from "@/components/motion/progress-ring";
import { formatCurrency } from "@/lib/billing/format";
import { royalFrame } from "@/lib/interactive-styles";
import { getTx } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import type { InvoiceStatus } from "@/types/domain";

/** The invoice's receipt: the paid share as a ring, beside the total, the paid amount and the balance. */
export async function InvoiceReceipt({
  total,
  paid,
  balance,
  status,
}: {
  total: number;
  paid: number;
  balance: number;
  status: InvoiceStatus;
}) {
  const tx = await getTx();
  const paidPercent = total > 0 ? Math.round(Math.min(1, Math.max(0, paid / total)) * 100) : 0;
  // Drafts and cancelled invoices aren't being collected, so their balance isn't flagged.
  const settled = status === "draft" || status === "cancelled";

  return (
    <section
      className={cn(royalFrame, "khatam royal-rise grid sm:grid-cols-[auto_1fr]")}
      style={{ "--khatam-opacity": "0.05", animationDelay: "80ms" } as React.CSSProperties}
    >
      <div className="flex items-center justify-center border-b border-border/70 px-8 py-6 sm:border-e sm:border-b-0">
        <ProgressRing value={paidPercent} size={124} stroke={7}>
          <span className="flex flex-col items-center leading-tight">
            <span className="font-heading text-3xl font-medium tabular-nums">{paidPercent}%</span>
            <span className="text-xs text-muted-foreground">{tx("Paid")}</span>
          </span>
        </ProgressRing>
      </div>
      <dl className="grid sm:grid-cols-3">
        {[
          { label: tx("Total"), value: total, tone: "" },
          { label: tx("Paid"), value: paid, tone: paid > 0 ? "text-success-text" : "" },
          {
            label: tx("Balance Due"),
            value: balance,
            tone: settled ? "" : balance > 0 ? "text-warning-text" : "text-success-text",
          },
        ].map((figure, index) => (
          <div
            key={figure.label}
            className={cn(
              "flex flex-col justify-center gap-1 px-6 py-5",
              index > 0 && "border-t border-border/70 sm:border-s sm:border-t-0",
            )}
          >
            <dt className="text-xs text-muted-foreground">{figure.label}</dt>
            <dd className={cn("font-heading text-2xl font-medium tabular-nums sm:text-[1.7rem]", figure.tone)}>
              {formatCurrency(figure.value)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
