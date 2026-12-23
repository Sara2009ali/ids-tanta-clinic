import { describe, expect, it } from "vitest";
import { clientIp, createRateLimiter } from "./signup-limits";

describe("createRateLimiter", () => {
  it("refuses a key past its limit, without affecting others", () => {
    const limiter = createRateLimiter(2, 1000);
    expect(limiter.take("a", 0)).toBe(true);
    expect(limiter.take("a", 1)).toBe(true);
    expect(limiter.take("a", 2)).toBe(false);
    expect(limiter.take("b", 2)).toBe(true);
  });
  it("opens again once the window passes", () => {
    const limiter = createRateLimiter(1, 1000);
    limiter.take("a", 0);
    expect(limiter.take("a", 999)).toBe(false);
    expect(limiter.take("a", 1000)).toBe(true);
  });
});

describe("clientIp", () => {
  it("takes the first forwarded address, or null", () => {
    expect(clientIp("203.0.113.7, 10.0.0.1")).toBe("203.0.113.7");
    expect(clientIp(null)).toBeNull();
    expect(clientIp("")).toBeNull();
  });
});
