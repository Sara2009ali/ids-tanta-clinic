import { describe, expect, it } from "vitest";
import { ALL_BRANCHES, decideStaffBranch } from "./staff-branch";

describe("decideStaffBranch", () => {
  it("gives admins every branch, whatever was sent", () => {
    expect(decideStaffBranch("admin", "a", ["a", "b"])).toEqual({ ok: true, branchId: null });
    expect(decideStaffBranch("admin", undefined, ["a", "b"])).toEqual({ ok: true, branchId: null });
  });
  it("ties staff of a one-branch clinic to that branch", () => {
    expect(decideStaffBranch("reception", undefined, ["a"])).toEqual({ ok: true, branchId: "a" });
  });
  it("accepts a chosen branch, or every branch when asked for by name", () => {
    expect(decideStaffBranch("doctor", "b", ["a", "b"])).toEqual({ ok: true, branchId: "b" });
    expect(decideStaffBranch("doctor", ALL_BRANCHES, ["a", "b"])).toEqual({ ok: true, branchId: null });
  });
  it("refuses a missing or foreign branch instead of opening every branch", () => {
    expect(decideStaffBranch("reception", undefined, ["a", "b"])).toEqual({ ok: false });
    expect(decideStaffBranch("reception", "", ["a", "b"])).toEqual({ ok: false });
    expect(decideStaffBranch("reception", "zzz", ["a", "b"])).toEqual({ ok: false });
    expect(decideStaffBranch("reception", undefined, [])).toEqual({ ok: false });
  });
});
