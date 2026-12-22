import { netPaymentAmount, type NetPaymentAmountInput } from "@/lib/billing/calculations";

// Pure math behind the branches summary (/branches). Loading lives in
// summary-queries.ts.

export const SUMMARY_PERIODS = ["today", "yesterday", "week"] as const;
export type SummaryPeriod = (typeof SUMMARY_PERIODS)[number];

export function parseSummaryPeriod(value: string | string[] | undefined): SummaryPeriod {
  const first = Array.isArray(value) ? value[0] : value;
  return SUMMARY_PERIODS.find((period) => period === first) ?? "today";
}

/** Days before the period that count as "usual" for a branch. */
const USUAL_DAYS = 28;

export interface SummaryBounds {
  start: Date;
  /** Exclusive. */
  end: Date;
  usualStart: Date;
}

/** Calendar days in the app's timezone. "week" is the last 7 days, today included. */
export function summaryBounds(period: SummaryPeriod, now: Date = new Date()): SummaryBounds {
  const day = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  const from = period === "today" ? 0 : period === "yesterday" ? -1 : -6;
  return { start: day(from), end: day(period === "yesterday" ? 0 : 1), usualStart: day(from - USUAL_DAYS) };
}

export interface VisitCounts {
  total: number;
  /** Came to the branch: checked in, waiting, in treatment or completed. */
  attended: number;
  /** Cancelled or didn't show up. */
  missed: number;
  /** Today's visits that nobody has checked in yet. */
  upcoming: number;
  /** From an earlier day, still "scheduled": nobody recorded what happened. */
  notUpdated: number;
}

export interface UsualVisits {
  total: number;
  missed: number;
}

export type BranchAlert =
  | { kind: "missed"; percent: number; usualPercent: number }
  | { kind: "notUpdated"; count: number };

export interface BranchSummary extends VisitCounts {
  id: string;
  name: string;
  collected: number;
  alerts: BranchAlert[];
}

export interface SummaryBranch {
  id: string;
  name: string;
  isActive: boolean;
}

export interface VisitRow {
  branch_id: string;
  status: string;
  scheduled_start: string;
}

export interface PaymentRow extends NetPaymentAmountInput {
  invoices: { branch_id: string };
}

const ATTENDED = new Set(["checked_in", "waiting", "in_treatment", "completed"]);
const MISSED = new Set(["cancelled", "no_show"]);

/**
 * Only what stands out. A handful of visits can't show a pattern, so small
 * numbers never raise an alert, and "higher than usual" compares a branch
 * with its own last four weeks, not with the other branches.
 */
export function branchAlerts(visits: VisitCounts, usual: UsualVisits | undefined): BranchAlert[] {
  const alerts: BranchAlert[] = [];
  if (usual && usual.total >= 20 && visits.total >= 5 && visits.missed >= 3) {
    const rate = visits.missed / visits.total;
    const usualRate = usual.missed / usual.total;
    if (rate - usualRate >= 0.15) {
      alerts.push({ kind: "missed", percent: Math.round(rate * 100), usualPercent: Math.round(usualRate * 100) });
    }
  }
  if (visits.notUpdated >= 3 && visits.notUpdated / visits.total >= 0.3) {
    alerts.push({ kind: "notUpdated", count: visits.notUpdated });
  }
  return alerts;
}

/** One entry per branch, in the order given. A closed branch shows only if something happened there. */
export function summarizeBranches({
  branches,
  visits,
  payments,
  usual,
  now = new Date(),
}: {
  branches: readonly SummaryBranch[];
  visits: readonly VisitRow[];
  payments: readonly PaymentRow[];
  usual: ReadonlyMap<string, UsualVisits>;
  now?: Date;
}): BranchSummary[] {
  const today = summaryBounds("today", now).start.getTime();
  const rows = new Map(
    branches.map((b) => [
      b.id,
      { id: b.id, name: b.name, collected: 0, total: 0, attended: 0, missed: 0, upcoming: 0, notUpdated: 0, alerts: [] } as BranchSummary,
    ]),
  );
  const active = new Set(branches.filter((b) => b.isActive).map((b) => b.id));

  for (const visit of visits) {
    const row = rows.get(visit.branch_id);
    if (!row) continue;
    active.add(row.id);
    row.total += 1;
    if (ATTENDED.has(visit.status)) row.attended += 1;
    else if (MISSED.has(visit.status)) row.missed += 1;
    else if (new Date(visit.scheduled_start).getTime() < today) row.notUpdated += 1;
    else row.upcoming += 1;
  }
  for (const payment of payments) {
    const row = rows.get(payment.invoices.branch_id);
    if (!row) continue;
    active.add(row.id);
    row.collected += netPaymentAmount(payment);
  }
  return [...rows.values()]
    .filter((row) => active.has(row.id))
    .map((row) => ({ ...row, alerts: branchAlerts(row, usual.get(row.id)) }));
}

export function summaryTotals(branches: readonly BranchSummary[]): VisitCounts & { collected: number } {
  const sum = (pick: (branch: BranchSummary) => number) => branches.reduce((total, branch) => total + pick(branch), 0);
  return {
    collected: sum((b) => b.collected),
    total: sum((b) => b.total),
    attended: sum((b) => b.attended),
    missed: sum((b) => b.missed),
    upcoming: sum((b) => b.upcoming),
    notUpdated: sum((b) => b.notUpdated),
  };
}
