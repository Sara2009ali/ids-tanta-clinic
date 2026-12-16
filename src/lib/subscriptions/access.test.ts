import { describe, expect, it } from "vitest";
import { daysLeft, extendPeriod, hasAccess, subscriptionTriggerEffect } from "@/lib/subscriptions/access";

const NOW = new Date("2026-12-16T12:00:00Z");
const FUTURE = "2026-12-20T12:00:00Z";
const PAST = "2026-12-10T12:00:00Z";

describe("subscription access", () => {
  it("never locks a clinic with no subscription row or a complimentary one", () => {
    expect(hasAccess(null, NOW)).toBe(true);
    expect(hasAccess({ status: "complimentary", trial_ends_at: null, current_period_end: null }, NOW)).toBe(true);
  });

  it("allows a trial until it ends", () => {
    expect(hasAccess({ status: "trialing", trial_ends_at: FUTURE, current_period_end: null }, NOW)).toBe(true);
    expect(hasAccess({ status: "trialing", trial_ends_at: PAST, current_period_end: null }, NOW)).toBe(false);
  });

  it("allows paid, failed-renewal and canceled clinics until the paid period ends", () => {
    for (const status of ["active", "past_due", "canceled"] as const) {
      expect(hasAccess({ status, trial_ends_at: null, current_period_end: FUTURE }, NOW)).toBe(true);
      expect(hasAccess({ status, trial_ends_at: null, current_period_end: PAST }, NOW)).toBe(false);
    }
  });

  it("locks a suspended clinic", () => {
    expect(hasAccess({ status: "suspended", trial_ends_at: null, current_period_end: FUTURE }, NOW)).toBe(false);
  });

  it("counts whole days left, never below zero", () => {
    expect(daysLeft(FUTURE, NOW)).toBe(4);
    expect(daysLeft(PAST, NOW)).toBe(0);
    expect(daysLeft(null, NOW)).toBeNull();
  });

  it("extends from the later of now and the current end", () => {
    expect(extendPeriod(null, 30, NOW)).toBe("2027-01-15T12:00:00.000Z");
    expect(extendPeriod(PAST, 30, NOW)).toBe("2027-01-15T12:00:00.000Z");
    expect(extendPeriod(FUTURE, 30, NOW)).toBe("2027-01-19T12:00:00.000Z");
  });

  it("understands Paymob's trigger names whatever their spelling", () => {
    expect(subscriptionTriggerEffect("Successful Transaction")).toBe("renewed");
    expect(subscriptionTriggerEffect("Failed Overdue Transaction")).toBe("payment_failed");
    expect(subscriptionTriggerEffect("failed transaction")).toBe("payment_failed");
    expect(subscriptionTriggerEffect("suspended")).toBe("suspended");
    expect(subscriptionTriggerEffect("CANCELED")).toBe("canceled");
    expect(subscriptionTriggerEffect("resumed")).toBe("resumed");
    expect(subscriptionTriggerEffect("Subscription Created")).toBe("created");
    expect(subscriptionTriggerEffect("add_secondry_card")).toBe("ignore");
  });
});
