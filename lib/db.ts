import pg, { type Pool, type PoolClient } from "pg";
import { supabaseCa } from "../supabase/ca.ts";

export type Role = "MANAGER" | "EMPLOYEE";

export type User = {
  id: string;
  name: string;
  department: string;
  title: string;
  role: Role;
};

const globalForDb = globalThis as typeof globalThis & { crystalPool?: Pool };

export function createDb(connectionString: string, connectionTimeoutMillis = 10_000) {
  if (!/^postgres(?:ql)?:\/\//i.test(connectionString)) {
    throw new Error("DATABASE_URL must be a PostgreSQL connection string.");
  }
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("DATABASE_URL could not be read. Check the URL and percent-encode reserved characters in the password.");
  }
  if (url.hash) {
    throw new Error("DATABASE_URL contains a URL fragment. Percent-encode reserved characters such as # in the database password.");
  }
  const isSupabase = url.hostname.endsWith(".pooler.supabase.com") || url.hostname.endsWith(".supabase.co");
  const hasCustomCertificate = ["sslrootcert", "sslcert", "sslkey"].some((key) => url.searchParams.has(key));
  const ssl = isSupabase && !hasCustomCertificate ? { ca: supabaseCa, rejectUnauthorized: true } : undefined;
  if (ssl) {
    // The driver otherwise replaces the bundled CA with SSL options parsed from the URL.
    url.searchParams.delete("ssl");
    url.searchParams.delete("sslmode");
  } else if (isSupabase && !url.searchParams.has("sslmode")) {
    url.searchParams.set("sslmode", "verify-full");
  }
  return new pg.Pool({ connectionString: url.href, max: 5, connectionTimeoutMillis, ssl });
}

export function db() {
  if (globalForDb.crystalPool) return globalForDb.crystalPool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");

  const pool = createDb(connectionString);
  pool.on("error", (error) => console.error("Idle database connection closed", error.name));
  globalForDb.crystalPool = pool;
  return pool;
}

export async function withTransaction<T>(pool: Pool, run: (client: PoolClient) => Promise<T>) {
  const client = await pool.connect();
  let discardConnection = false;
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      discardConnection = true;
    }
    throw error;
  } finally {
    client.release(discardConnection);
  }
}
