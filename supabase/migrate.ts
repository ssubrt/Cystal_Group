import "dotenv/config";
import { readFile, readdir } from "node:fs/promises";
import { db, withTransaction } from "../lib/db.ts";

async function migrate() {
  const pool = db();
  const directory = new URL("./migrations/", import.meta.url);

  try {
    await withTransaction(pool, async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(hashtext('crystal-check-ins:migrations'))");
      await client.query("SET LOCAL search_path TO public");
      await client.query(`
        CREATE SCHEMA IF NOT EXISTS crystal_private;
        REVOKE ALL ON SCHEMA crystal_private FROM PUBLIC;
        CREATE TABLE IF NOT EXISTS crystal_private.migrations (
          name TEXT PRIMARY KEY,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);
      const { rows: applied } = await client.query<{ name: string }>("SELECT name FROM crystal_private.migrations");
      const completed = new Set(applied.map(({ name }) => name));

      // Adopt migrations already applied by the earlier database setup without replaying them.
      const { rows: [legacy] } = await client.query<{ present: boolean }>(
        "SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS present",
      );
      const old = legacy.present
        ? await client.query<{ name: string }>(`
            SELECT migration_name AS name FROM public._prisma_migrations
            WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
          `)
        : { rows: [] };
      const previouslyApplied = new Set(old.rows.map(({ name }) => name));

      for (const file of (await readdir(directory)).filter((name) => /^\d+_.+\.sql$/.test(name)).sort()) {
        const name = file.slice(0, -4);
        if (completed.has(name)) continue;
        if (!previouslyApplied.has(name)) await client.query(await readFile(new URL(file, directory), "utf8"));
        await client.query("INSERT INTO crystal_private.migrations (name) VALUES ($1)", [name]);
        console.log(name);
      }
    });
    console.log("Database schema is up to date.");
  } finally {
    await pool.end();
  }
}

migrate().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
