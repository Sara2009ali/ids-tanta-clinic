import { describe, it, expect } from "vitest";
import { classifySignInError, isDuplicateAuthError } from "@/lib/auth/errors";

describe("isDuplicateAuthError", () => {
  it("returns false for null/undefined", () => {
    expect(isDuplicateAuthError(null)).toBe(false);
    expect(isDuplicateAuthError(undefined)).toBe(false);
  });

  it("returns true for the email_exists error code", () => {
    expect(isDuplicateAuthError({ code: "email_exists", message: "" })).toBe(true);
  });

  it("returns true when the message mentions the email is already registered", () => {
    expect(isDuplicateAuthError({ message: "A user with this email address has already been registered" })).toBe(true);
  });

  it("returns true when the message says the user already exists", () => {
    expect(isDuplicateAuthError({ message: "User already exists" })).toBe(true);
  });

  it("returns false for an unrelated error", () => {
    expect(isDuplicateAuthError({ code: "weak_password", message: "Password is too weak" })).toBe(false);
  });
});

describe("classifySignInError", () => {
  it("reports wrong credentials only for the invalid_credentials code or other 4xx", () => {
    expect(classifySignInError({ code: "invalid_credentials", status: 400 })).toBe("invalid_credentials");
    expect(classifySignInError({ code: "email_not_confirmed", status: 400 })).toBe("invalid_credentials");
  });

  it("reports rate limiting separately", () => {
    expect(classifySignInError({ status: 429 })).toBe("rate_limited");
    expect(classifySignInError({ code: "over_request_rate_limit", status: 429 })).toBe("rate_limited");
  });

  it("reports an unreachable or failing auth service as unavailable", () => {
    expect(classifySignInError({ name: "AuthRetryableFetchError", status: 0 })).toBe("unavailable");
    expect(classifySignInError({ status: 503 })).toBe("unavailable");
    expect(classifySignInError({ name: "AuthUnknownError" })).toBe("unavailable");
    expect(classifySignInError(null)).toBe("unavailable");
  });
});
