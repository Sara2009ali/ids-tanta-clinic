import { describe, expect, it } from "vitest";
import { createAttemptLimiter, parseSignUpCode, signUpCodeMatches } from "./signup-code";

describe("parseSignUpCode", () => {
  it("keeps sign-up closed when the code is missing or short enough to guess", () => {
    for (const value of [undefined, "", "   ", "enabled", "123456789"]) expect(parseSignUpCode(value)).toBeNull();
  });
  it("accepts a long enough code", () => {
    expect(parseSignUpCode(" Clinic-7H2K9 ")).toBe("clinic-7h2k9");
  });
});

describe("signUpCodeMatches", () => {
  it("ignores case and spaces around the code only", () => {
    expect(signUpCodeMatches("clinic-7h2k9", " CLINIC-7H2K9 ")).toBe(true);
    for (const wrong of ["", "clinic-7h2k", "clinic-7h2k99", "clinic-7h2k8", "clinic 7h2k9"]) {
      expect(signUpCodeMatches("clinic-7h2k9", wrong)).toBe(false);
    }
  });
});

describe("createAttemptLimiter", () => {
  it("blocks after too many wrong codes, then opens again", () => {
    const limiter = createAttemptLimiter(2, 1000);
    limiter.fail(0);
    expect(limiter.blocked(1)).toBe(false);
    limiter.fail(1);
    expect(limiter.blocked(2)).toBe(true);
    expect(limiter.blocked(1002)).toBe(false);
  });
});
