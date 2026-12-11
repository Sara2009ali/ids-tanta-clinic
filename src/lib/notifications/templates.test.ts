import { describe, expect, it } from "vitest";
import { makeTx } from "@/lib/i18n/ui-text";
import {
  buildAppointmentReminderNotification,
  buildInstallmentOverdueNotification,
  buildLowStockNotification,
  buildRecallCreatedNotification,
  buildStaffInvitedNotification,
} from "./events";
import { NOTIFICATION_TEMPLATES, fillTemplate, localizeNotification, parseTemplate } from "./templates";

const en = makeTx("en");
const ar = makeTx("ar");
const base = { clinicId: "c", createdBy: "u", recipientStaffIds: ["s"] };

/** Every notification the app can write today, as stored in the database. */
const stored = [
  buildRecallCreatedNotification({ ...base, recallId: "r", procedureName: "Scaling", dueDate: "2027-06-11" }),
  buildStaffInvitedNotification({ ...base, staffId: "s", fullName: "Mona Adel", role: "reception" }),
  buildAppointmentReminderNotification({ ...base, appointmentId: "a", window: "next_day", patientName: "A patient", scheduledStartLabel: "Dec 12, 10:00 AM" } as Parameters<typeof buildAppointmentReminderNotification>[0]),
  buildLowStockNotification({ ...base, productId: "p", productName: "Gloves", stockLevel: 3, reorderThreshold: 5 } as Parameters<typeof buildLowStockNotification>[0]),
  buildInstallmentOverdueNotification({ ...base, invoiceId: "i", installmentId: "n", patientName: "Omar", sequence: 2, invoiceNumber: "INV-000011", dueDate: "2026-12-01", remainingLabel: "EGP 500.00" } as Parameters<typeof buildInstallmentOverdueNotification>[0]),
  {
    source: "compensation.rule_missing",
    title: "Missing compensation rule",
    body: "A payment was recorded for Dr. Unknown with no matching compensation rate. Add a rule to resolve it.",
  },
].map((n) => ({ source: n.source, title: n.title, body: n.body ?? null }));

describe("notification templates", () => {
  it("parses back exactly what fillTemplate wrote", () => {
    const tpl = NOTIFICATION_TEMPLATES["inventory.low_stock"].body;
    const text = fillTemplate(tpl, { productName: "Bond, 5ml", stockLevel: 3, reorderThreshold: 5 });
    expect(parseTemplate(tpl, text)).toEqual({ productName: "Bond, 5ml", stockLevel: "3", reorderThreshold: "5" });
    expect(parseTemplate(tpl, "something else")).toBeNull();
  });

  it("covers every source the builders write", () => {
    for (const n of stored) expect(n.source in NOTIFICATION_TEMPLATES).toBe(true);
  });

  it("shows stored notifications as written in English, with the role as a label", () => {
    for (const n of stored) {
      const body = n.source === "staff.invited" ? n.body!.replace("as reception.", "as Reception.") : n.body;
      expect(localizeNotification(n, en)).toEqual({ title: n.title, body });
    }
  });

  it("shows every stored notification fully in Arabic, keeping the data", () => {
    for (const n of stored) {
      const shown = localizeNotification(n, ar);
      const text = `${shown.title} ${shown.body}`
        .replace(/Scaling|Mona Adel|Gloves|Omar|INV-000011|EGP/g, "");
      expect(text, n.source).not.toMatch(/[A-Za-z]/);
    }
    const reminder = localizeNotification(stored[2], ar).body!;
    expect(reminder).toContain("مريض");
    expect(reminder).toContain("ديسمبر");
    expect(localizeNotification(stored[1], ar).body).toContain("Mona Adel");
  });

  it("leaves unknown sources and non-matching bodies as stored", () => {
    const odd = { source: "something.new", title: "Hello", body: "World" };
    expect(localizeNotification(odd, ar)).toEqual({ title: "Hello", body: "World" });
  });
});
