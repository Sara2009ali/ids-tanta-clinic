import { describe, expect, it } from "vitest";
import { NAV_ITEMS, visibleNavItems } from "@/components/layout/nav-items";
import { PERMISSIONS } from "@/lib/authz/permissions";

const shows = (permissions: string[], multiBranch: boolean) =>
  visibleNavItems(NAV_ITEMS, permissions, "admin", multiBranch).some((item) => item.href === "/branches");

describe("branches summary in the menu", () => {
  it("shows only to clinic managers, and only with more than one branch", () => {
    expect(shows([PERMISSIONS.SETTINGS_MANAGE], true)).toBe(true);
    expect(shows([PERMISSIONS.SETTINGS_MANAGE], false)).toBe(false);
    expect(shows([PERMISSIONS.BILLING_VIEW, PERMISSIONS.REPORTS_VIEW], true)).toBe(false);
  });
});
