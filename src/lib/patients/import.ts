import { patientFormSchema, type PatientFormValues } from "@/lib/patients/schema";
import { msg } from "@/lib/i18n/ui-text";

/**
 * Patient import from Excel/CSV, shared by the browser (preview) and the
 * server action (which re-runs everything before saving). Pure: no I/O.
 * Error texts are English keys, translated where they are shown.
 */

export const IMPORT_FIELDS = [
  "full_name",
  "first_name",
  "last_name",
  "phone",
  "date_of_birth",
  "gender",
  "email",
  "address",
  "national_id",
  "occupation",
  "referral_source",
  "emergency_contact_name",
  "emergency_contact_phone",
  "allergies",
  "medical_conditions",
  "clinical_notes",
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number];

export const IMPORT_FIELD_LABELS: Record<ImportField, string> = {
  full_name: msg("Full name"),
  first_name: msg("First name"),
  last_name: msg("Last name"),
  phone: msg("Phone"),
  date_of_birth: msg("Date of birth"),
  gender: msg("Gender"),
  email: msg("Email"),
  address: msg("Address"),
  national_id: msg("National ID"),
  occupation: msg("Occupation"),
  referral_source: msg("Referral source"),
  emergency_contact_name: msg("Emergency contact name"),
  emergency_contact_phone: msg("Emergency contact phone"),
  allergies: msg("Allergies"),
  medical_conditions: msg("Medical conditions"),
  clinical_notes: msg("Notes"),
};

export const MAX_IMPORT_ROWS = 2000;

/** Header spellings seen in clinic spreadsheets, Arabic and English, already normalized. */
const HEADER_ALIASES: Record<string, ImportField> = {};
function alias(field: ImportField, ...names: string[]) {
  for (const name of names) HEADER_ALIASES[normalizeHeader(name)] = field;
}

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

function westernDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (d) => String(Math.max(ARABIC_DIGITS.indexOf(d), PERSIAN_DIGITS.indexOf(d))));
}

export function normalizeHeader(header: string): string {
  return westernDigits(header)
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[_\-.:/\\*()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

alias("full_name", "name", "full name", "patient name", "patient", "الاسم", "اسم المريض", "الاسم بالكامل", "الاسم الكامل", "اسم", "المريض");
alias("first_name", "first name", "first", "given name", "الاسم الأول", "الاسم الاول");
alias("last_name", "last name", "last", "surname", "family name", "اسم العائلة", "الاسم الأخير", "اللقب");
alias("phone", "phone", "mobile", "phone number", "mobile number", "tel", "telephone", "cell", "whatsapp", "الهاتف", "رقم الهاتف", "التليفون", "تليفون", "الموبايل", "موبايل", "رقم الموبايل", "المحمول", "رقم التليفون", "واتساب", "رقم الواتساب");
alias("date_of_birth", "date of birth", "dob", "birth date", "birthday", "birthdate", "تاريخ الميلاد", "تاريخ الميلاد ", "الميلاد");
alias("gender", "gender", "sex", "النوع", "الجنس");
alias("email", "email", "e mail", "email address", "mail", "البريد الالكتروني", "البريد الإلكتروني", "الايميل", "الإيميل", "البريد");
alias("address", "address", "العنوان", "عنوان", "السكن");
alias("national_id", "national id", "national number", "id number", "nid", "الرقم القومي", "رقم قومي", "رقم البطاقة");
alias("occupation", "occupation", "job", "profession", "المهنة", "الوظيفة");
alias("referral_source", "referral source", "referral", "source", "how did you hear", "مصدر الإحالة", "عرفنا منين", "المصدر");
alias("emergency_contact_name", "emergency contact", "emergency contact name", "جهة اتصال الطوارئ", "اسم جهة الطوارئ");
alias("emergency_contact_phone", "emergency phone", "emergency contact phone", "هاتف الطوارئ", "رقم الطوارئ");
alias("allergies", "allergies", "allergy", "الحساسية", "حساسية");
alias("medical_conditions", "medical conditions", "medical history", "conditions", "chronic diseases", "الأمراض المزمنة", "امراض مزمنة", "التاريخ المرضي", "الامراض");
alias("clinical_notes", "notes", "note", "comments", "remarks", "ملاحظات", "ملاحظة", "تعليقات");

/** Best guess of which field each column holds; null = ignore the column. Each field is used at most once. */
export function guessMapping(headers: string[]): (ImportField | null)[] {
  const used = new Set<ImportField>();
  return headers.map((header) => {
    const field = HEADER_ALIASES[normalizeHeader(header ?? "")];
    if (!field || used.has(field)) return null;
    used.add(field);
    return field;
  });
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Spreadsheet cell → trimmed text. Dates become YYYY-MM-DD; whole numbers keep every digit. */
export function cellToText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  }
  if (typeof value === "number") return Number.isInteger(value) ? value.toFixed(0) : String(value);
  return String(value).trim();
}

/** Egyptian numbers as 01XXXXXXXXX: restores the leading zero Excel drops and the +20 / 0020 prefix. Other numbers keep their digits. */
export function normalizePhone(raw: string): string {
  const text = westernDigits(raw).trim();
  if (!text) return "";
  const plus = text.startsWith("+");
  let digits = text.replace(/\D/g, "");
  if (digits.startsWith("0020")) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith("20") && digits.length === 12) digits = `0${digits.slice(2)}`;
  else if (digits.length === 10 && digits.startsWith("1")) digits = `0${digits}`;
  else if (plus && !digits.startsWith("0")) return `+${digits}`;
  return digits;
}

/** Accepts YYYY-MM-DD, DD/MM/YYYY (Egyptian order), DD-MM-YYYY, DD.MM.YYYY and Excel serial day numbers. */
export function parseDateText(raw: string): string | null {
  const text = westernDigits(raw).trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text);
  if (m) return isoDate(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text);
  if (m) return isoDate(Number(m[3]), Number(m[2]), Number(m[1]));
  if (/^\d{5}$/.test(text)) {
    const date = new Date(Date.UTC(1899, 11, 30) + Number(text) * 86_400_000);
    return isoDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  }
  return null;
}

export function parseGender(raw: string): PatientFormValues["gender"] | null {
  const text = normalizeHeader(raw);
  if (!text) return undefined;
  if (["m", "male", "man", "ذكر", "رجل", "ولد"].includes(text)) return "male";
  if (["f", "female", "woman", "انثي", "انثى", "ست", "سيده", "بنت"].includes(text)) return "female";
  return null;
}

function splitList(raw: string): string[] {
  return raw
    .split(/[,،;؛\n/]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export type RawImportRow = Partial<Record<ImportField, string>>;

export interface ImportRowResult {
  /** 1-based row number in the file, counting the header row. */
  rowNumber: number;
  values: PatientFormValues | null;
  errors: string[];
  /** Name to show in the preview, even for rows with errors. */
  displayName: string;
}

/** Applies the column mapping to the data rows (header row excluded). */
export function mapRows(rows: unknown[][], mapping: (ImportField | null)[]): RawImportRow[] {
  return rows.map((row) => {
    const out: RawImportRow = {};
    mapping.forEach((field, index) => {
      if (!field) return;
      const text = cellToText(row[index]);
      if (text) out[field] = text;
    });
    return out;
  });
}

export function isBlankRow(row: RawImportRow): boolean {
  return Object.values(row).every((value) => !value);
}

/** Validates one mapped row with the same schema as the New Patient form. */
export function buildPatientFromRow(raw: RawImportRow, rowNumber: number): ImportRowResult {
  const errors: string[] = [];
  let first = raw.first_name ?? "";
  let last = raw.last_name ?? "";
  if (!first && !last && raw.full_name) {
    const parts = raw.full_name.split(/\s+/).filter(Boolean);
    first = parts[0] ?? "";
    last = parts.slice(1).join(" ");
  }
  const displayName = [first, last].filter(Boolean).join(" ") || raw.full_name || "";
  if (!first || !last) errors.push(msg("Write the patient's first and last name."));

  let dateOfBirth: string | undefined;
  if (raw.date_of_birth) {
    const parsed = parseDateText(raw.date_of_birth);
    if (parsed) dateOfBirth = parsed;
    else errors.push(msg("Date of birth isn't a valid date (use DD/MM/YYYY)."));
  }

  const gender = parseGender(raw.gender ?? "");
  if (gender === null) errors.push(msg("Gender must be male or female."));

  const candidate = {
    first_name: first,
    last_name: last,
    date_of_birth: dateOfBirth,
    gender: gender ?? undefined,
    phone: raw.phone ? normalizePhone(raw.phone) : undefined,
    email: raw.email,
    address: raw.address,
    national_id: raw.national_id ? westernDigits(raw.national_id).replace(/\s+/g, "") : undefined,
    occupation: raw.occupation,
    referral_source: raw.referral_source,
    emergency_contact_name: raw.emergency_contact_name,
    emergency_contact_phone: raw.emergency_contact_phone ? normalizePhone(raw.emergency_contact_phone) : undefined,
    allergies: raw.allergies ? splitList(raw.allergies) : [],
    medical_conditions: raw.medical_conditions ? splitList(raw.medical_conditions) : [],
    clinical_notes: raw.clinical_notes,
  };

  const parsed = patientFormSchema.safeParse(candidate);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "");
      if (field === "first_name" || field === "last_name") continue; // already reported above
      if (!errors.includes(issue.message)) errors.push(issue.message);
    }
  }

  return { rowNumber, values: errors.length === 0 && parsed.success ? parsed.data : null, errors, displayName };
}

/** Marks rows whose phone or national ID repeats an earlier row, or a patient already in the clinic. */
export function markDuplicates(
  results: ImportRowResult[],
  existing: { phones: Set<string>; nationalIds: Set<string> },
): ImportRowResult[] {
  const phones = new Set(existing.phones);
  const nationalIds = new Set(existing.nationalIds);
  return results.map((result) => {
    if (!result.values) return result;
    const { phone, national_id: nationalId } = result.values;
    if (phone && phones.has(phone)) {
      return { ...result, values: null, errors: [msg("A patient with this phone number already exists.")] };
    }
    if (nationalId && nationalIds.has(nationalId)) {
      return { ...result, values: null, errors: [msg("A patient with this national ID already exists.")] };
    }
    if (phone) phones.add(phone);
    if (nationalId) nationalIds.add(nationalId);
    return result;
  });
}

/** Full pipeline for the data rows of a sheet: map, drop blank rows, validate, then de-duplicate. */
export function prepareImport(
  dataRows: unknown[][],
  mapping: (ImportField | null)[],
  existing: { phones: Set<string>; nationalIds: Set<string> } = { phones: new Set(), nationalIds: new Set() },
): ImportRowResult[] {
  const results: ImportRowResult[] = [];
  mapRows(dataRows, mapping).forEach((raw, index) => {
    if (isBlankRow(raw)) return;
    results.push(buildPatientFromRow(raw, index + 2));
  });
  return markDuplicates(results, existing);
}

export function mappingProblems(mapping: (ImportField | null)[]): string[] {
  const has = (field: ImportField) => mapping.includes(field);
  if (has("full_name") || (has("first_name") && has("last_name"))) return [];
  return [msg("Choose the column that has the patient's name (full name, or first and last name).")];
}
