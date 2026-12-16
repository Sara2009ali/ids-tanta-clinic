import { describe, expect, it } from "vitest";
import {
  buildPatientFromRow,
  cellToText,
  guessMapping,
  mappingProblems,
  normalizePhone,
  parseDateText,
  parseGender,
  prepareImport,
} from "./import";

describe("normalizePhone", () => {
  it("restores Egyptian numbers to 01XXXXXXXXX", () => {
    expect(normalizePhone("1012345678")).toBe("01012345678"); // Excel dropped the zero
    expect(normalizePhone("+20 101 234 5678")).toBe("01012345678");
    expect(normalizePhone("00201012345678")).toBe("01012345678");
    expect(normalizePhone("010-1234-5678")).toBe("01012345678");
    expect(normalizePhone("٠١٠١٢٣٤٥٦٧٨")).toBe("01012345678");
  });
  it("keeps other numbers", () => {
    expect(normalizePhone("0403334455")).toBe("0403334455");
    expect(normalizePhone("+966501234567")).toBe("+966501234567");
    expect(normalizePhone("")).toBe("");
  });
});

describe("parseDateText", () => {
  it("reads Egyptian day-first and ISO dates", () => {
    expect(parseDateText("15/03/1990")).toBe("1990-03-15");
    expect(parseDateText("5-3-1990")).toBe("1990-03-05");
    expect(parseDateText("1990-03-15")).toBe("1990-03-15");
    expect(parseDateText("١٥/٠٣/١٩٩٠")).toBe("1990-03-15");
  });
  it("reads Excel serial days and rejects nonsense", () => {
    expect(parseDateText("32947")).toBe("1990-03-15");
    expect(parseDateText("31/02/1990")).toBeNull();
    expect(parseDateText("sometime")).toBeNull();
  });
});

describe("parseGender", () => {
  it("understands Arabic and English", () => {
    expect(parseGender("ذكر")).toBe("male");
    expect(parseGender("أنثى")).toBe("female");
    expect(parseGender("F")).toBe("female");
    expect(parseGender("")).toBeUndefined();
    expect(parseGender("؟")).toBeNull();
  });
});

describe("cellToText", () => {
  it("keeps all digits of big numbers and formats dates", () => {
    expect(cellToText(29001011234567)).toBe("29001011234567");
    expect(cellToText(new Date(Date.UTC(1990, 2, 15)))).toBe("1990-03-15");
    expect(cellToText(null)).toBe("");
  });
});

describe("guessMapping", () => {
  it("matches Arabic and English headers, each field once", () => {
    expect(guessMapping(["اسم المريض", "رقم الموبايل", "تاريخ الميلاد", "النوع", "Phone", "شيء آخر"])).toEqual([
      "full_name",
      "phone",
      "date_of_birth",
      "gender",
      null,
      null,
    ]);
    expect(guessMapping(["First Name", "Last Name", "E-mail"])).toEqual(["first_name", "last_name", "email"]);
  });
  it("requires a name column", () => {
    expect(mappingProblems(["phone"])).toHaveLength(1);
    expect(mappingProblems(["first_name", "last_name"])).toEqual([]);
  });
});

describe("buildPatientFromRow", () => {
  it("splits a full name and validates like the patient form", () => {
    const r = buildPatientFromRow({ full_name: "Ahmed Mohamed Ali", phone: "1012345678", allergies: "بنسلين، لاتكس" }, 2);
    expect(r.errors).toEqual([]);
    expect(r.values).toMatchObject({ first_name: "Ahmed", last_name: "Mohamed Ali", phone: "01012345678", allergies: ["بنسلين", "لاتكس"] });
  });
  it("reports every problem in a row", () => {
    const r = buildPatientFromRow({ full_name: "Ahmed", date_of_birth: "99/99/1990", gender: "x", email: "nope" }, 7);
    expect(r.values).toBeNull();
    expect(r.errors).toEqual([
      "Write the patient's first and last name.",
      "Date of birth isn't a valid date (use DD/MM/YYYY).",
      "Gender must be male or female.",
      "Enter a valid email address",
    ]);
  });
});

describe("prepareImport", () => {
  it("skips blank rows, numbers rows as in the file, and flags duplicates", () => {
    const results = prepareImport(
      [
        ["Sara Ali", "01011111111"],
        [null, ""],
        ["Mona Adel", "1011111111"], // same phone as row 2 once normalized
        ["Omar Samy", "01022222222"], // already in the clinic
        ["Laila Nour", "01033333333"],
      ],
      ["full_name", "phone"],
      { phones: new Set(["01022222222"]), nationalIds: new Set() },
    );
    expect(results.map((r) => [r.rowNumber, r.values ? "ok" : r.errors[0]])).toEqual([
      [2, "ok"],
      [4, "A patient with this phone number already exists."],
      [5, "A patient with this phone number already exists."],
      [6, "ok"],
    ]);
  });
});
