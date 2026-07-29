// @vercel/postgres reads process.env.POSTGRES_URL specifically, but a
// database connected via Vercel's native Neon integration (rather than the
// legacy "Vercel Postgres" storage tab) only sets DATABASE_URL /
// DATABASE_URL_UNPOOLED. Alias it so either provisioning path works.
if (!process.env.POSTGRES_URL && process.env.DATABASE_URL) {
  process.env.POSTGRES_URL = process.env.DATABASE_URL;
}

export { sql } from "@vercel/postgres";

export function isDbConfigured(): boolean {
  return Boolean(process.env.POSTGRES_URL || process.env.DATABASE_URL);
}
