import { beforeEach, describe, expect, it, vi } from "vitest";

/** The server actions around 0052, with the database, mail service and request mocked. */
const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  updateUserById: vi.fn(),
  createUser: vi.fn(),
  signIn: vi.fn(),
  sendMail: vi.fn(),
  after: [] as Promise<unknown>[],
  cookies: new Map<string, string>(),
  ip: "1.1.1.1",
  locale: "en",
}));

vi.mock("server-only", () => ({}));
vi.mock("nodemailer", () => ({ createTransport: () => ({ sendMail: mocks.sendMail }) }));
vi.mock("next/server", () => ({ after: (fn: () => Promise<unknown>) => mocks.after.push(fn()) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": mocks.ip }),
  cookies: async () => ({
    get: (name: string) => (mocks.cookies.has(name) ? { value: mocks.cookies.get(name) } : undefined),
    set: (name: string, value: string) => mocks.cookies.set(name, value),
  }),
}));
vi.mock("@/lib/i18n/server", async () => {
  const { makeTx } = await import("@/lib/i18n/ui-text");
  const { en } = await import("@/lib/i18n/en");
  return { getLocale: async () => mocks.locale, getDictionary: () => en, getTx: async () => makeTx(mocks.locale as "en") };
});
vi.mock("@/lib/auth/session", () => ({ getCurrentStaff: async () => null }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signInWithPassword: mocks.signIn } }) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: mocks.rpc,
    from: () => ({ select: () => ({ gte: async () => ({ count: 0 }), ilike: async () => ({ data: [] }) }) }),
    auth: { admin: { updateUserById: mocks.updateUserById, createUser: mocks.createUser } },
  }),
}));

import { login } from "./actions";
import { cleanCode } from "./codes";
import { requestResetCode, setPasswordWithCode, verifyResetCode } from "./password-reset";
import { KNOWN_BROWSER_COOKIE, SIGN_IN_LIMITS } from "./throttle";
import { signUpClinic } from "@/lib/onboarding/actions";

const REQUEST = "11111111-1111-4111-8111-111111111111";
let account: string | null;
let codeIsRight: boolean;
let issued: string | null;

/** What the database answers; `limits: false` stands for 0052 not being applied. */
function database({ limits = true } = {}) {
  mocks.rpc.mockImplementation(async (name: string) => {
    if (name === "find_login_user") return { data: account, error: null };
    if (name === "issue_auth_code") return { data: issued, error: null };
    if (name === "check_auth_code") return { data: codeIsRight, error: null };
    return limits ? { data: true, error: null } : { data: null, error: { code: "PGRST202" } };
  });
}
const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const sentMail = () => mocks.sendMail.mock.calls[0][0];

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.sendMail.mockResolvedValue({});
  vi.stubEnv("SUPABASE_SECRET_KEY", "test-secret");
  vi.stubEnv("DENTRA_MAIL_USER", "support@dentra.test");
  vi.stubEnv("DENTRA_MAIL_PASSWORD", "test-password");
  vi.stubEnv("DENTRA_EMAIL_CONFIRMATION", "");
  mocks.cookies.clear();
  mocks.after.length = 0;
  mocks.ip = `10.0.0.${Math.floor(Math.random() * 1e9)}`;
  mocks.locale = "en";
  account = "user-1";
  codeIsRight = true;
  issued = REQUEST;
  mocks.updateUserById.mockResolvedValue({ error: null });
  database();
});

describe("forgotten password", () => {
  it("answers the same for known and unknown emails, but only emails the known one", async () => {
    const known = await requestResetCode("owner@clinic.test");
    await Promise.all(mocks.after);
    expect(mocks.sendMail).toHaveBeenCalledTimes(1);
    expect(sentMail().to).toBe("owner@clinic.test");
    expect(sentMail().text).toMatch(/\b\d{6}\b/);

    account = null;
    const unknown = await requestResetCode("nobody@clinic.test");
    await Promise.all(mocks.after);
    expect(unknown).toEqual(known);
    expect(mocks.sendMail).toHaveBeenCalledTimes(1);
  });

  it("never sends the database the email or the code itself", async () => {
    await requestResetCode("owner@clinic.test");
    await Promise.all(mocks.after);
    const code = sentMail().text.match(/\b\d{6}\b/)[0];
    const call = mocks.rpc.mock.calls.find(([name]) => name === "issue_auth_code");
    expect(JSON.stringify(call)).not.toContain("owner@");
    expect(JSON.stringify(call)).not.toContain(code);
  });

  it("emails Arabic to someone using Arabic", async () => {
    mocks.locale = "ar";
    await requestResetCode("owner@clinic.test");
    await Promise.all(mocks.after);
    expect(sentMail().html).toContain('dir="rtl"');
    expect(sentMail().html).toContain("تعيين كلمة مرور جديدة");
  });

  it("does nothing while email isn't set up", async () => {
    vi.stubEnv("DENTRA_MAIL_PASSWORD", "");
    expect((await requestResetCode("owner@clinic.test")).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("says so when the same email asks too often", async () => {
    issued = null;
    const result = await requestResetCode("owner@clinic.test");
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("several codes") });
  });

  it("changes the password only with the right code", async () => {
    const attempt = { requestId: REQUEST, email: "owner@clinic.test", code: "123456" };
    expect(await verifyResetCode(attempt)).toEqual({ ok: true });
    expect(await setPasswordWithCode(attempt, "short", "short")).toMatchObject({ ok: false });
    expect(await setPasswordWithCode(attempt, "long-enough", "different")).toMatchObject({ ok: false });
    codeIsRight = false;
    expect(await setPasswordWithCode(attempt, "long-enough", "long-enough")).toMatchObject({ ok: false, startAgain: true });
    expect(mocks.updateUserById).not.toHaveBeenCalled();
    codeIsRight = true;
    expect(await setPasswordWithCode(attempt, "long-enough", "long-enough")).toEqual({ ok: true });
    expect(mocks.updateUserById).toHaveBeenCalledWith("user-1", { password: "long-enough" });
  });

  it("reads codes typed on an Arabic keyboard", () => {
    expect(cleanCode("١٢٣ ٤٥٦")).toBe("123456");
    expect(cleanCode("۱۲۳۴۵۶")).toBe("123456");
  });
});

describe("sign-in limits", () => {
  const tryLogin = (email: string) => login({}, form({ email, password: "guess" }));
  const wrong = { error: { code: "invalid_credentials", status: 400 } };

  // Without 0052 the count is kept in memory, which is what these exercise.
  beforeEach(() => database({ limits: false }));

  it("stops guessing at one account, and leaves others alone", async () => {
    mocks.signIn.mockResolvedValue(wrong);
    for (let i = 0; i < SIGN_IN_LIMITS.accountFromNetwork; i += 1) await tryLogin("a@clinic.test");
    expect(mocks.signIn).toHaveBeenCalledTimes(SIGN_IN_LIMITS.accountFromNetwork);
    expect((await tryLogin("A@clinic.test ")).error).toMatch(/Too many/);
    expect(mocks.signIn).toHaveBeenCalledTimes(SIGN_IN_LIMITS.accountFromNetwork);
    expect((await tryLogin("b@clinic.test")).error).toMatch(/Incorrect/);
  });

  it("stops guessing spread over many networks, but the owner's own browser still gets in", async () => {
    mocks.signIn.mockResolvedValue({ error: null });
    await expect(tryLogin("owner@clinic.test")).rejects.toThrow("redirect:/dashboard");
    const cookie = mocks.cookies.get(KNOWN_BROWSER_COOKIE)!;
    mocks.cookies.clear();

    mocks.signIn.mockResolvedValue(wrong);
    for (let i = 0; i < SIGN_IN_LIMITS.account; i += 1) {
      mocks.ip = `20.0.0.${i}`;
      await tryLogin("owner@clinic.test");
    }
    mocks.ip = "20.0.1.1";
    expect((await tryLogin("owner@clinic.test")).error).toMatch(/Too many/);

    mocks.cookies.set(KNOWN_BROWSER_COOKIE, "made-up.signature");
    expect((await tryLogin("owner@clinic.test")).error).toMatch(/Too many/);

    mocks.signIn.mockResolvedValue({ error: null });
    mocks.cookies.set(KNOWN_BROWSER_COOKIE, cookie);
    await expect(tryLogin("owner@clinic.test")).rejects.toThrow("redirect:/dashboard");
  });
});

describe("confirming the email at sign-up", () => {
  const details = {
    clinic_name: "Test clinic",
    timezone: "Africa/Cairo",
    full_name: "Test Owner",
    email: "new@clinic.test",
    password: "long-enough",
    confirm_password: "long-enough",
  };
  beforeEach(() => {
    account = null;
    mocks.createUser.mockResolvedValue({ data: null, error: { message: "stop here" } });
  });

  it("is skipped until it's switched on", async () => {
    await signUpClinic({}, form(details));
    expect(mocks.createUser).toHaveBeenCalledTimes(1);
    expect(mocks.sendMail).not.toHaveBeenCalled();
  });

  it("is skipped when switched on without a mail service, so nobody is locked out", async () => {
    vi.stubEnv("DENTRA_EMAIL_CONFIRMATION", "enabled");
    vi.stubEnv("DENTRA_MAIL_PASSWORD", "");
    await signUpClinic({}, form(details));
    expect(mocks.createUser).toHaveBeenCalledTimes(1);
  });

  it("creates nothing until the right code comes back", async () => {
    vi.stubEnv("DENTRA_EMAIL_CONFIRMATION", "enabled");
    const first = await signUpClinic({}, form(details));
    expect(first.codeRequestId).toBe(REQUEST);
    expect(sentMail().to).toBe("new@clinic.test");

    codeIsRight = false;
    const second = await signUpClinic({}, form({ ...details, code: "000000", code_request_id: REQUEST }));
    expect(second).toMatchObject({ codeRequestId: REQUEST, error: expect.stringContaining("wrong or has expired") });
    expect(mocks.createUser).not.toHaveBeenCalled();

    codeIsRight = true;
    await signUpClinic({}, form({ ...details, code: "123456", code_request_id: REQUEST }));
    expect(mocks.createUser).toHaveBeenCalledTimes(1);
  });

  it("says so when the email can't be sent, and creates nothing", async () => {
    vi.stubEnv("DENTRA_EMAIL_CONFIRMATION", "enabled");
    mocks.sendMail.mockRejectedValue(Object.assign(new Error("new@clinic.test refused"), { code: "EAUTH" }));
    const result = await signUpClinic({}, form(details));
    expect(result.codeRequestId).toBeUndefined();
    expect(result.error).toMatch(/couldn't send the code/);
    expect(mocks.createUser).not.toHaveBeenCalled();
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("new@clinic.test");
  });

  it("shows the same screen for an email that already has an account, and emails a note without a code", async () => {
    vi.stubEnv("DENTRA_EMAIL_CONFIRMATION", "enabled");
    account = "user-1";
    expect((await signUpClinic({}, form(details))).codeRequestId).toBe(REQUEST);
    expect(sentMail().text).not.toMatch(/\b\d{6}\b/);
  });
});
