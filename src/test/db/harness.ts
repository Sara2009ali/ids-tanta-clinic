import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

/**
 * In-process Postgres (PGlite, no Docker) with every migration in
 * supabase/migrations applied in order on top of a minimal Supabase stub
 * (supabase-stub.sql). Lets RLS / tenant-isolation tests run against the
 * real schema and real policies, not mocks.
 */

const ROOT = path.resolve(__dirname, "../../..");
const MIGRATIONS_DIR = path.join(ROOT, "supabase", "migrations");
const STUB_SQL = path.join(__dirname, "supabase-stub.sql");

export function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort();
}

export async function createMigratedDatabase(): Promise<PGlite> {
  const db = await PGlite.create({ extensions: { btree_gist, pg_trgm, pgcrypto } });
  await db.exec(readFileSync(STUB_SQL, "utf8"));

  for (const file of migrationFiles()) {
    const sql = readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    try {
      await db.exec(sql);
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`);
    }
  }

  return db;
}

/**
 * Runs `fn` inside a transaction as the given auth user, exactly the way
 * PostgREST does it: SET LOCAL ROLE authenticated + the JWT sub claim.
 * Always rolls back, so tests can't leak state into each other.
 */
export async function asUser<T>(
  db: PGlite,
  userId: string,
  fn: (tx: Pick<PGlite, "query">) => Promise<T>,
): Promise<T> {
  let result: T | undefined;
  await db
    .transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
      await tx.query(
        "select set_config('request.jwt.claims', $1, true)",
        [JSON.stringify({ sub: userId, role: "authenticated" })],
      );
      await tx.exec("set local role authenticated");
      result = await fn(tx);
      await tx.rollback();
    })
    .catch((error: Error) => {
      if (!/rollback/i.test(error.message)) throw error;
    });
  return result as T;
}
