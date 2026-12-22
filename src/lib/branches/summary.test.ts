import { describe, expect, it } from "vitest";
import { branchAlerts, parseSummaryPeriod, summarizeBranches, summaryBounds, summaryTotals, type VisitRow } from "@/lib/branches/summary";
import { localIsoDate } from "@/lib/time/local-date";

const NOW = new Date(2026, 11, 22, 14, 0);
const at = (day: number, hour = 10) => new Date(2026, 11, day, hour).toISOString();
const visit = (branch_id: string, status: string, scheduled_start = at(22)): VisitRow => ({ branch_id, status, scheduled_start });
const BRANCHES = [
  { id: "a", name: "Tanta", isActive: true },
  { id: "b", name: "El Mahalla", isActive: true },
  { id: "c", name: "Closed", isActive: false },
];

describe("summaryBounds", () => {
  it.each([
    ["today", "2026-12-22", "2026-12-23", "2026-11-24"],
    ["yesterday", "2026-12-21", "2026-12-22", "2026-11-23"],
    ["week", "2026-12-16", "2026-12-23", "2026-11-18"],
  ] as const)("%s covers whole local days", (period, start, end, usualStart) => {
    const bounds = summaryBounds(period, NOW);
    expect([bounds.start, bounds.end, bounds.usualStart].map((d) => localIsoDate(d))).toEqual([start, end, usualStart]);
    expect(bounds.start.getHours()).toBe(0);
  });

  it("falls back to today for an unknown period", () => {
    expect(parseSummaryPeriod("year")).toBe("today");
    expect(parseSummaryPeriod(undefined)).toBe("today");
    expect(parseSummaryPeriod(["week", "today"])).toBe("week");
  });
});

describe("summarizeBranches", () => {
  const result = summarizeBranches({
    branches: BRANCHES,
    visits: [
      visit("a", "completed"),
      visit("a", "waiting"),
      visit("a", "cancelled"),
      visit("a", "confirmed", at(22, 9)),
      visit("a", "scheduled", at(21)),
      visit("b", "no_show"),
      visit("elsewhere", "completed"),
    ],
    payments: [
      { amount: 500, type: "payment", invoices: { branch_id: "a" } },
      { amount: 120, type: "refund", invoices: { branch_id: "a" } },
      { amount: 300, type: "payment", invoices: { branch_id: "b" } },
    ],
    usual: new Map(),
    now: NOW,
  });

  it("puts each visit and payment in its own branch, refunds subtracted", () => {
    expect(result.map((b) => b.id)).toEqual(["a", "b"]);
    expect(result[0]).toMatchObject({ collected: 380, total: 5, attended: 2, missed: 1, upcoming: 1, notUpdated: 1 });
    expect(result[1]).toMatchObject({ collected: 300, total: 1, attended: 0, missed: 1 });
  });

  it("adds up to the clinic's total", () => {
    expect(summaryTotals(result)).toEqual({ collected: 680, total: 6, attended: 2, missed: 2, upcoming: 1, notUpdated: 1 });
  });

  it("shows a closed branch only when something happened there", () => {
    const closed = summarizeBranches({ branches: BRANCHES, visits: [visit("c", "completed")], payments: [], usual: new Map(), now: NOW });
    expect(closed.map((b) => b.id)).toEqual(["a", "b", "c"]);
  });
});

describe("branchAlerts", () => {
  const counts = { total: 10, attended: 6, missed: 4, upcoming: 0, notUpdated: 0 };

  it("flags missed visits well above the branch's own usual rate", () => {
    expect(branchAlerts(counts, { total: 100, missed: 10 })).toEqual([{ kind: "missed", percent: 40, usualPercent: 10 }]);
  });

  it("stays quiet when that rate is usual, history is thin or the day is small", () => {
    expect(branchAlerts(counts, { total: 100, missed: 35 })).toEqual([]);
    expect(branchAlerts(counts, { total: 5, missed: 0 })).toEqual([]);
    expect(branchAlerts(counts, undefined)).toEqual([]);
    expect(branchAlerts({ ...counts, total: 3, attended: 1, missed: 2 }, { total: 100, missed: 0 })).toEqual([]);
  });

  it("flags a branch that isn't recording what happened to its visits", () => {
    expect(branchAlerts({ total: 10, attended: 6, missed: 0, upcoming: 0, notUpdated: 4 }, undefined)).toEqual([{ kind: "notUpdated", count: 4 }]);
    expect(branchAlerts({ total: 30, attended: 27, missed: 0, upcoming: 0, notUpdated: 3 }, undefined)).toEqual([]);
  });
});
