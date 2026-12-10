import { describe, expect, it } from "vitest";
import { isPublicSignUpValue } from "./signup-mode-value";

describe("isPublicSignUpValue", () => {
  it("is closed when the flag is unset or empty", () => {
    expect(isPublicSignUpValue(undefined)).toBe(false);
    expect(isPublicSignUpValue("")).toBe(false);
    expect(isPublicSignUpValue("   ")).toBe(false);
  });

  it("opens only for the explicit value 'enabled'", () => {
    expect(isPublicSignUpValue("enabled")).toBe(true);
    expect(isPublicSignUpValue(" Enabled ")).toBe(true);
  });

  it("fails closed for anything else, including truthy-looking values", () => {
    for (const value of ["true", "1", "yes", "on", "enable", "disabled", "enabled!"]) {
      expect(isPublicSignUpValue(value)).toBe(false);
    }
  });
});
