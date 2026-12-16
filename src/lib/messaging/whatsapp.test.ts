import { describe, expect, it } from "vitest";
import { reminderText, toWhatsAppNumber, whatsAppLink } from "./whatsapp";

describe("toWhatsAppNumber", () => {
  it("turns Egyptian mobiles into 20 + number without the zero", () => {
    expect(toWhatsAppNumber("01012345678")).toBe("201012345678");
    expect(toWhatsAppNumber("+20 122 333 4455")).toBe("201223334455");
    expect(toWhatsAppNumber("00201552223344")).toBe("201552223344");
    expect(toWhatsAppNumber("1012345678")).toBe("201012345678");
    expect(toWhatsAppNumber("٠١٠١٢٣٤٥٦٧٨")).toBe("201012345678");
  });
  it("keeps explicit international numbers", () => {
    expect(toWhatsAppNumber("+966 50 123 4567")).toBe("966501234567");
    expect(toWhatsAppNumber("00966501234567")).toBe("966501234567");
  });
  it("rejects landlines, typos and blanks", () => {
    expect(toWhatsAppNumber("0403334455")).toBeNull(); // Tanta landline
    expect(toWhatsAppNumber("0108375927490")).toBeNull(); // one digit too many
    expect(toWhatsAppNumber("")).toBeNull();
    expect(toWhatsAppNumber(null)).toBeNull();
  });
});

describe("reminderText", () => {
  const details = {
    patientName: "Mona Adel Hassan",
    clinicName: "Smile Clinic",
    clinicPhone: "0403334455",
    doctorName: "Dr. Karim Youssef",
    start: new Date("2026-12-17T08:30:00Z"), // 10:30 in Cairo
    timeZone: "Africa/Cairo",
  };
  it("writes the Arabic reminder with the Cairo time", () => {
    const text = reminderText("ar", details);
    expect(text).toContain("مرحبًا Mona");
    expect(text).toContain("Smile Clinic");
    expect(text).toContain("١٠:٣٠");
    expect(text).toContain("0403334455");
  });
  it("writes the English reminder and drops the contact line without a phone", () => {
    const text = reminderText("en", { ...details, clinicPhone: null });
    expect(text).toBe(
      "Hello Mona, this is a reminder of your appointment at Smile Clinic on Thursday 17 December at 10:30 am with Dr. Karim Youssef.",
    );
  });
  it("encodes the text into the link", () => {
    expect(whatsAppLink("201012345678", "a b&c")).toBe("https://wa.me/201012345678?text=a%20b%26c");
  });
});
