/**
 * Installment plans (0044_invoice_installments.sql). Pure logic only, so it
 * runs the same on the server, in the scheduler and in tests.
 *
 * Which installment is paid is derived from the invoice's paid_amount,
 * applied to installments in due-date order: the earliest is covered first.
 */

export interface InstallmentInput {
  id: string;
  sequence: number;
  /** YYYY-MM-DD */
  dueDate: string;
  amount: number;
}

export type InstallmentStatus = "paid" | "partially_paid" | "upcoming" | "overdue";

export interface InstallmentWithStatus extends InstallmentInput {
  paidAmount: number;
  remaining: number;
  status: InstallmentStatus;
}

/** Money in piasters, so 0.1 + 0.2 style float errors never mark an installment unpaid. */
function toCents(value: number): number {
  return Math.round(value * 100);
}

/**
 * @param today YYYY-MM-DD in the clinic's timezone. An installment due today is not overdue yet.
 */
export function allocateInstallments(
  installments: InstallmentInput[],
  invoicePaidAmount: number,
  today: string,
): InstallmentWithStatus[] {
  const ordered = [...installments].sort((a, b) =>
    a.dueDate === b.dueDate ? a.sequence - b.sequence : a.dueDate < b.dueDate ? -1 : 1,
  );
  let leftCents = Math.max(0, toCents(invoicePaidAmount));

  return ordered.map((installment) => {
    const amountCents = toCents(installment.amount);
    const paidCents = Math.min(amountCents, leftCents);
    leftCents -= paidCents;
    const remainingCents = amountCents - paidCents;

    let status: InstallmentStatus;
    if (remainingCents === 0) status = "paid";
    else if (installment.dueDate < today) status = "overdue";
    else if (paidCents > 0) status = "partially_paid";
    else status = "upcoming";

    return { ...installment, paidAmount: paidCents / 100, remaining: remainingCents / 100, status };
  });
}

export interface InstallmentSummary {
  overdueCount: number;
  overdueAmount: number;
  /** The first installment that still needs money, if any. */
  nextDue: InstallmentWithStatus | null;
}

export function summarizeInstallments(allocated: InstallmentWithStatus[]): InstallmentSummary {
  const overdue = allocated.filter((i) => i.status === "overdue");
  return {
    overdueCount: overdue.length,
    overdueAmount: overdue.reduce((sum, i) => sum + toCents(i.remaining), 0) / 100,
    nextDue: allocated.find((i) => i.status !== "paid") ?? null,
  };
}

function addMonthsToIsoDate(isoDate: string, months: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  // Clamp to the month's last day: Jan 31 + 1 month -> Feb 28/29, not Mar 3.
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}

export interface PlannedInstallment {
  dueDate: string;
  amount: number;
}

/**
 * Splits a total into `count` monthly installments starting on `firstDueDate`.
 * Amounts are whole pounds where possible; the rounding difference goes on
 * the last installment so the plan always adds up to the total exactly.
 */
export function buildEqualPlan(total: number, count: number, firstDueDate: string): PlannedInstallment[] {
  if (!Number.isInteger(count) || count < 1) return [];
  const totalCents = toCents(total);
  const baseCents = Math.floor(totalCents / count / 100) * 100;
  return Array.from({ length: count }, (_, index) => {
    const isLast = index === count - 1;
    const cents = isLast ? totalCents - baseCents * (count - 1) : baseCents;
    return { dueDate: addMonthsToIsoDate(firstDueDate, index), amount: cents / 100 };
  });
}

export function planTotal(plan: PlannedInstallment[]): number {
  return plan.reduce((sum, item) => sum + toCents(item.amount), 0) / 100;
}

/** Event key for the "installment overdue" notification: one alert per installment. */
export function buildInstallmentOverdueEventKey(installmentId: string): string {
  return `billing.installment_overdue:${installmentId}`;
}
