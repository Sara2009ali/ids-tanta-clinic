import { normalizePhone } from "@/lib/patients/import";

/** Languages a patient message can be written in (independent of the UI language). */
export type MessageLanguage = "ar" | "en";

/**
 * The number in the international digits-only form wa.me expects, or null
 * when it can't be a WhatsApp number. Egyptian mobiles (01X XXXX XXXX, also
 * written +20…, 0020… or with the leading zero lost) become 201XXXXXXXXX;
 * other numbers are accepted only with an explicit international prefix.
 */
export function toWhatsAppNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const normalized = normalizePhone(phone);
  if (/^01[0125]\d{8}$/.test(normalized)) return `20${normalized.slice(1)}`;
  if (normalized.startsWith("+")) {
    const digits = normalized.slice(1);
    return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
  }
  const raw = phone.replace(/[^\d+]/g, "");
  if (raw.startsWith("00")) {
    const digits = raw.slice(2);
    return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
  }
  return null;
}

export function whatsAppLink(number: string, text: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export interface ReminderDetails {
  patientName: string;
  clinicName: string;
  clinicPhone: string | null;
  doctorName: string;
  start: Date;
  timeZone: string;
}

/** The appointment reminder text, in the chosen message language. */
export function reminderText(language: MessageLanguage, details: ReminderDetails): string {
  const locale = language === "ar" ? "ar-EG" : "en-GB";
  const date = details.start.toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: details.timeZone,
  });
  const time = details.start.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", hour12: true, timeZone: details.timeZone });
  const firstName = details.patientName.trim().split(/\s+/)[0] ?? "";

  if (language === "ar") {
    const contact = details.clinicPhone ? ` للتأكيد أو لتغيير الموعد يرجى التواصل معنا على ${details.clinicPhone}.` : "";
    return `مرحبًا ${firstName}، نذكّركم بموعدكم في ${details.clinicName} يوم ${date} الساعة ${time} مع ${details.doctorName}.${contact}`;
  }
  const contact = details.clinicPhone ? ` To confirm or change it, please contact us on ${details.clinicPhone}.` : "";
  return `Hello ${firstName}, this is a reminder of your appointment at ${details.clinicName} on ${date} at ${time} with ${details.doctorName}.${contact}`;
}
