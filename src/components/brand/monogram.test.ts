import { describe, expect, it } from "vitest";
import { monogram } from "@/components/brand/monogram";

describe("monogram", () => {
  it("takes the first letters of the first and last words", () => {
    expect(monogram("amira hassan")).toBe("A‌H");
    expect(monogram("Omar Adel Mahmoud")).toBe("O‌M");
  });

  it("keeps Arabic initials apart with a zero-width non-joiner", () => {
    expect(monogram("محمد علي")).toBe("م‌ع");
  });

  it("handles one word and empty names", () => {
    expect(monogram("Laila")).toBe("L‌");
    expect(monogram("   ")).toBe("·");
  });
});
