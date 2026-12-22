import { TriangleAlert } from "lucide-react";
import { TreasuryBand } from "@/components/billing/treasury-band";
import { OpenBranchButton } from "@/components/branches/open-branch-button";
import { CountUp } from "@/components/motion/count-up";
import { summaryBounds, summaryTotals, type BranchAlert, type BranchSummary, type SummaryPeriod } from "@/lib/branches/summary";
import { getTx } from "@/lib/i18n/server";
import { intlLocale } from "@/lib/i18n/format";
import type { Tx } from "@/lib/i18n/ui-text";
import { APP_TIMEZONE } from "@/lib/time/app-timezone";
import { cn } from "@/lib/utils";

function periodCaption(period: SummaryPeriod, tx: Tx): string {
  const { start, end } = summaryBounds(period);
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(intlLocale(tx.locale), { timeZone: APP_TIMEZONE, ...options }).format(date);
  if (period !== "week") return format(start, { weekday: "long", day: "numeric", month: "long" });
  const short = { day: "numeric", month: "long" } as const;
  return `${format(start, short)} – ${format(new Date(end.getTime() - 1), short)}`;
}

function alertText(alert: BranchAlert, tx: Tx): string {
  return alert.kind === "missed"
    ? tx("Cancellations and no-shows are higher than usual: {percent}%, usually {usual}%.", {
        percent: alert.percent,
        usual: alert.usualPercent,
      })
    : tx("Visits left without an update: {count}. Ask the branch to record what happened.", { count: alert.count });
}

/** The clinic's totals, then a card per branch: money, what happened to its visits, and only what needs attention. */
export async function BranchesOverview({ branches, period }: { branches: BranchSummary[]; period: SummaryPeriod }) {
  const tx = await getTx();
  const totals = summaryTotals(branches);

  return (
    <>
      <TreasuryBand
        primary={{ label: tx("Collected in all branches"), value: totals.collected, decimals: 2 }}
        caption={periodCaption(period, tx)}
        metrics={[
          { label: tx("Appointments"), value: totals.total },
          { label: tx("Attended"), value: totals.attended },
          { label: tx("Cancelled or no-show"), value: totals.missed },
        ]}
      />
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {branches.map((branch) => (
          <BranchCard key={branch.id} branch={branch} tx={tx} />
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        {tx("Collected is money received minus refunds, not profit. The numbers are only as complete as what each branch records.")}
      </p>
    </>
  );
}

function BranchCard({ branch, tx }: { branch: BranchSummary; tx: Tx }) {
  const parts = [
    { label: tx("Attended"), value: branch.attended, color: "bg-success" },
    { label: tx("Still to come"), value: branch.upcoming, color: "bg-gold" },
    { label: tx("Cancelled or no-show"), value: branch.missed, color: "bg-destructive" },
    { label: tx("Not updated"), value: branch.notUpdated, color: "bg-muted-foreground/50" },
  ].filter((part, index) => part.value > 0 || index === 0 || index === 2);

  return (
    <li className="royal-rise flex flex-col gap-4 rounded-2xl bg-card p-5 text-card-foreground shadow-elevation-low ring-1 ring-border">
      <div className="min-w-0">
        <h2 className="truncate font-heading text-xl font-medium" title={branch.name}>
          {branch.name}
        </h2>
        <p className="mt-2 text-xs text-muted-foreground">{tx("Collected")}</p>
        <p className="font-heading text-3xl font-medium text-gold-text">
          <CountUp value={branch.collected} decimals={2} />
        </p>
      </div>

      {branch.total === 0 ? (
        <p className="text-sm text-muted-foreground">{tx("No appointments in this period.")}</p>
      ) : (
        <div className="space-y-2.5">
          <p className="flex items-baseline justify-between text-sm">
            <span className="text-muted-foreground">{tx("Appointments")}</span>
            <span className="font-medium tabular-nums">{branch.total}</span>
          </p>
          <div aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-full">
            {parts.map((part) => part.value > 0 && <span key={part.label} className={part.color} style={{ flexGrow: part.value }} />)}
          </div>
          <ul className="space-y-1.5 text-sm">
            {parts.map((part) => (
              <li key={part.label} className="flex items-center gap-2">
                <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", part.color)} />
                <span className="text-muted-foreground">{part.label}</span>
                <span className="ms-auto font-medium tabular-nums">{part.value}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {branch.alerts.map((alert) => (
        <p key={alert.kind} className="flex items-start gap-2 rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning-text ring-1 ring-warning/25">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {alertText(alert, tx)}
        </p>
      ))}

      <OpenBranchButton branchId={branch.id} branchName={branch.name} />
    </li>
  );
}
