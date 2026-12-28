import { defineConfig } from "drizzle-kit";

/**
 * DATABASE_URL comes from the environment (.env.local locally, Vercel
 * Environment Variables in production) — never hardcode credentials here.
 * Drizzle Kit automatically loads `.env` / `.env.local` when present.
 * `generate` (schema → SQL, offline) works even with no DATABASE_URL set;
 * `push` / `migrate` will fail with a clear connection error without one.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
