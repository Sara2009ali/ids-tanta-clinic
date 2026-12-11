import { describe, expect, it } from "vitest";
import { allocateInstallments, buildEqualPlan, planTotal, summarizeInstallments } from "@/lib/billing/installments";

const plan = [
  { id: "a", sequence: 1, dueDate: "2027-01-01", amount: 2000 },
  { id: "b", sequence: 2, dueDate: "2027-02-01", amount: 2000 },
  { id: "c", sequence: 3, dueDate: "2027-03-01", amount: 2000 },
];

describe("allocateInstallments", () => {
  it("covers the earliest installments first", () => {
    const result = allocateInstallments(plan, 3000, "2026-12-15");
    expect(result.map((i) => [i.id, i.status, i.paidAmount, i.remaining])).toEqual([
      ["a", "paid", 2000, 0],
      ["b", "partially_paid", 1000, 1000],
      ["c", "upcoming", 0, 2000],
    ]);
  });

  it("marks an unpaid installment overdue only after its due day", () => {
    expect(allocateInstallments(plan, 0, "2027-01-01")[0].status).toBe("upcoming");
    expect(allocateInstallments(plan, 0, "2027-01-02")[0].status).toBe("overdue");
  });

  it("a partly paid installment past its date is overdue for the rest", () => {
    const [first] = allocateInstallments(plan, 500, "2027-01-10");
    expect(first).toMatchObject({ status: "overdue", paidAmount: 500, remaining: 1500 });
  });

  it("a refund (lower paid amount) makes the latest covered installment unpaid again", () => {
    expect(allocateInstallments(plan, 4000, "2027-02-10")[1].status).toBe("paid");
    expect(allocateInstallments(plan, 3500, "2027-02-10")[1].status).toBe("overdue");
  });

  it("sorts by due date even if stored out of order, and avoids float errors", () => {
    const odd = [
      { id: "y", sequence: 2, dueDate: "2027-02-01", amount: 0.2 },
      { id: "x", sequence: 1, dueDate: "2027-01-01", amount: 0.1 },
    ];
    const result = allocateInstallments(odd, 0.30000000000000004, "2027-03-01");
    expect(result.map((i) => [i.id, i.status])).toEqual([
      ["x", "paid"],
      ["y", "paid"],
    ]);
  });

  it("summarizes overdue count, amount and the next installment", () => {
    const summary = summarizeInstallments(allocateInstallments(plan, 500, "2027-02-15"));
    expect(summary.overdueCount).toBe(2);
    expect(summary.overdueAmount).toBe(3500);
    expect(summary.nextDue?.id).toBe("a");
  });
});

describe("buildEqualPlan", () => {
  it("splits into monthly installments that add up exactly", () => {
    const result = buildEqualPlan(1000, 3, "2027-01-15");
    expect(result).toEqual([
      { dueDate: "2027-01-15", amount: 333 },
      { dueDate: "2027-02-15", amount: 333 },
      { dueDate: "2027-03-15", amount: 334 },
    ]);
    expect(planTotal(result)).toBe(1000);
  });

  it("keeps end-of-month dates inside short months", () => {
    expect(buildEqualPlan(300, 3, "2027-01-31").map((i) => i.dueDate)).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
    ]);
  });

  it("handles piasters on the last installment", () => {
    const result = buildEqualPlan(100.5, 2, "2027-01-01");
    expect(result.map((i) => i.amount)).toEqual([50, 50.5]);
  });

  it("returns nothing for a non-positive count", () => {
    expect(buildEqualPlan(100, 0, "2027-01-01")).toEqual([]);
  });
});
