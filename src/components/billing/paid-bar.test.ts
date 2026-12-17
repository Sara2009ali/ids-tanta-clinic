import { describe, expect, it } from "vitest";
import { paidShare } from "./paid-bar";

describe("paidShare", () => {
  it("is the paid fraction of the total", () => {
    expect(paidShare(1000, 2400, "partially_paid")).toBeCloseTo(0.4167, 3);
    expect(paidShare(850, 850, "paid")).toBe(1);
    expect(paidShare(0, 5200, "unpaid")).toBe(0);
  });

  it("stays between 0 and 1", () => {
    expect(paidShare(900, 850, "paid")).toBe(1);
    expect(paidShare(-50, 850, "partially_paid")).toBe(0);
  });

  it("has no bar for drafts, cancelled invoices or zero totals", () => {
    expect(paidShare(0, 300, "draft")).toBeNull();
    expect(paidShare(100, 300, "cancelled")).toBeNull();
    expect(paidShare(0, 0, "unpaid")).toBeNull();
  });
});
