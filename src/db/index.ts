import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import * as schema from "./schema";

type Db = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsPostgresqlDb?: Db;
};

/**
 * Hosted Postgres providers (Neon, Supabase, RDS, …) require TLS, while a
 * local Docker/Postgres usually does not. Enable SSL when the connection
 * string asks for it, the host looks like a cloud provider, or we are in
 * production pointing at a non-local host.
 */
function requiresSsl(connectionString: string): boolean {
  if (/sslmode=(require|verify-ca|verify-full)/i.test(connectionString)) return true;
  try {
    const host = new URL(connectionString).hostname;
    if (
      host.includes("neon.tech") ||
      host.includes("amazonaws.com") ||
      host.includes("supabase") ||
      host.includes("pooler")
    ) {
      return true;
    }
    if (process.env.NODE_ENV === "production" && host !== "localhost" && host !== "127.0.0.1") {
      return true;
    }
  } catch {
    // Unparseable URL — let `pg` surface the real error when a query runs.
  }
  return false;
}

let cachedPool: Pool | undefined;
let cachedDb: Db | undefined;

function getPool(): Pool {
  if (cachedPool) return cachedPool;
  if (globalForDb.__arenaNextJsPostgresqlPool) {
    cachedPool = globalForDb.__arenaNextJsPostgresqlPool;
    return cachedPool;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    // Thrown lazily, on first actual DB use — NOT at import time. This keeps
    // `next build` (which imports every route module, but must not need a
    // live database) working before DATABASE_URL is configured on Vercel.
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local for local dev, " +
        "or add DATABASE_URL in Vercel → Settings → Environment Variables. " +
        "Static pages build fine without it; only DB-backed API routes need it.",
    );
  }

  const config: PoolConfig = {
    connectionString: databaseUrl,
    // Serverless instances each open their own pool; keep it small.
    max: 5,
  };
  if (requiresSsl(databaseUrl)) {
    config.ssl = { rejectUnauthorized: false };
  }

  const pool = new Pool(config);
  cachedPool = pool;
  if (process.env.NODE_ENV !== "production") {
    globalForDb.__arenaNextJsPostgresqlPool = pool;
  }
  return pool;
}

function getDb(): Db {
  if (cachedDb) return cachedDb;
  if (globalForDb.__arenaNextJsPostgresqlDb) {
    cachedDb = globalForDb.__arenaNextJsPostgresqlDb;
    return cachedDb;
  }
  const db = drizzle(getPool(), { schema });
  cachedDb = db;
  if (process.env.NODE_ENV !== "production") {
    globalForDb.__arenaNextJsPostgresqlDb = db;
  }
  return db;
}

/**
 * Lazily-initialised proxies: importing `@/db` never throws and never opens a
 * connection, so `next build` / typechecking succeed with no database
 * available. The pool + Drizzle client are created on first property access
 * (i.e. the first real query), matching the previous `{ db, pool }` API.
 */
function lazy<T extends object>(getReal: () => T): T {
  return new Proxy({} as T, {
    get(_target, prop) {
      if (prop === "then") return undefined; // never look thenable before init
      const real = getReal();
      const value = Reflect.get(real as object, prop, real);
      return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(real) : value;
    },
    has(_target, prop) {
      return Reflect.has(getReal() as object, prop);
    },
  });
}

export const pool: Pool = lazy<Pool>(getPool);
export const db: Db = lazy<Db>(getDb);
