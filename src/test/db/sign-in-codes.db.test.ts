import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createMigratedDatabase } from "./harness";

/** Emailed codes and sign-in limits (0052): expiry, tries, and how often someone may ask. */
let db: PGlite;

const issue = async (email = "email-a", purpose = "password_reset", code = "right") =>
  (await db.query<{ id: string | null }>("select public.issue_auth_code($1, $2, $3) as id", [purpose, email, code])).rows[0].id;
const check = async (id: string | null, code = "right", consume = false, email = "email-a", purpose = "password_reset") =>
  (await db.query<{ ok: boolean }>("select public.check_auth_code($1, $2, $3, $4, $5) as ok", [id, purpose, email, code, consume])).rows[0].ok;
const take = async (key: string, max: number) =>
  (await db.query<{ ok: boolean }>("select public.take_auth_limit($1, $2, 900) as ok", [key, max])).rows[0].ok;
/** Moves every code into the past, as if time had gone by. */
const age = (interval: string) => db.query(`update private.auth_codes set created_at = created_at - interval '${interval}'`);

beforeAll(async () => {
  db = await createMigratedDatabase();
}, 60_000);
beforeEach(() => db.exec("delete from private.auth_codes; delete from private.auth_limits;"));
afterAll(() => db.close());

describe("emailed codes", () => {
  it("accepts the right code, and only once after it is used", async () => {
    const id = await issue();
    expect(await check(id)).toBe(true);
    expect(await check(id, "right", true)).toBe(true);
    expect(await check(id)).toBe(false);
  });

  it("dies after 5 wrong tries, even for the right code", async () => {
    const id = await issue();
    for (let i = 0; i < 5; i += 1) expect(await check(id, "wrong")).toBe(false);
    expect(await check(id)).toBe(false);
  });

  it("dies after 10 minutes", async () => {
    const id = await issue();
    const { rows } = await db.query<{ minutes: number }>(
      "select extract(epoch from expires_at - created_at)::int / 60 as minutes from private.auth_codes",
    );
    expect(rows[0].minutes).toBe(10);
    await db.query("update private.auth_codes set expires_at = now() - interval '1 second'");
    expect(await check(id)).toBe(false);
  });

  it("works only for the email, purpose and request it was made for", async () => {
    const id = await issue();
    expect(await check(id, "right", false, "email-b")).toBe(false);
    expect(await check(id, "right", false, "email-a", "signup")).toBe(false);
    expect(await check("00000000-0000-4000-8000-000000000000")).toBe(false);
    expect(await check(id)).toBe(true);
  });

  it("gives one a minute, 5 an hour and 10 a day per email", async () => {
    expect(await issue()).not.toBeNull();
    expect(await issue()).toBeNull();
    expect(await issue("email-b")).not.toBeNull();
    for (let i = 0; i < 4; i += 1) {
      await age("2 minutes");
      expect(await issue()).not.toBeNull();
    }
    await age("2 minutes");
    expect(await issue()).toBeNull();
    await age("1 hour");
    for (let i = 0; i < 5; i += 1) {
      expect(await issue()).not.toBeNull();
      await age("2 minutes");
    }
    await age("1 hour");
    expect(await issue()).toBeNull();
    await age("1 day");
    expect(await issue()).not.toBeNull();
  });
});

describe("limits", () => {
  it("refuses past the maximum, then starts again when the window ends or is cleared", async () => {
    expect([await take("k", 2), await take("k", 2), await take("k", 2)]).toEqual([true, true, false]);
    expect(await take("other", 2)).toBe(true);
    await db.query("update private.auth_limits set window_ends_at = now() - interval '1 second' where key_hash = 'k'");
    expect(await take("k", 2)).toBe(true);
    await take("k", 2);
    await db.query("select public.clear_auth_limits(array['k'])");
    expect(await take("k", 2)).toBe(true);
  });
});

describe("find_login_user", () => {
  it("finds an account whatever the letter case, and nothing else", async () => {
    const { rows } = await db.query<{ id: string }>("insert into auth.users (email) values ('owner@clinic.test') returning id");
    const find = async (email: string) =>
      (await db.query<{ id: string | null }>("select public.find_login_user($1) as id", [email])).rows[0].id;
    expect(await find(" Owner@Clinic.test")).toBe(rows[0].id);
    expect(await find("nobody@clinic.test")).toBeNull();
  });
});
