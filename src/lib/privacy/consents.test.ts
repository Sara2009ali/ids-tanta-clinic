import { describe, expect, it } from "vitest";
import { currentConsents, type ConsentRecord } from "./consents";

const record = (id: string, kind: ConsentRecord["kind"], granted: boolean, recordedAt: string): ConsentRecord => ({
  id,
  kind,
  granted,
  method: "signed_form",
  givenBy: "patient",
  note: null,
  recordedAt,
  recordedBy: null,
});

describe("currentConsents", () => {
  it("takes the newest answer per kind (history is newest first)", () => {
    const history = [
      record("3", "messages", false, "2026-12-16T10:00:00Z"), // withdrew
      record("2", "data_processing", true, "2026-12-15T10:00:00Z"),
      record("1", "messages", true, "2026-12-14T10:00:00Z"),
    ];
    const current = currentConsents(history);
    expect(current.messages?.id).toBe("3");
    expect(current.messages?.granted).toBe(false);
    expect(current.data_processing?.id).toBe("2");
  });
  it("is null when never asked", () => {
    expect(currentConsents([])).toEqual({ data_processing: null, messages: null });
  });
});
