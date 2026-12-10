import { describe, expect, it } from "vitest";
import { createMigratedDatabase, migrationFiles } from "./harness";

describe("supabase migrations", () => {
  it("apply cleanly, in order, on a fresh database", async () => {
    const db = await createMigratedDatabase();
    const { rows } = await db.query<{ count: number }>(
      "select count(*)::int as count from pg_tables where schemaname = 'public'",
    );
    expect(migrationFiles().length).toBeGreaterThan(0);
    expect(rows[0].count).toBeGreaterThan(40);
    await db.close();
  }, 120_000);
});
