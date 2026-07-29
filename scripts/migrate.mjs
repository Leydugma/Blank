import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import "dotenv/config";
import { sql } from "@vercel/postgres";

// Same alias as lib/db.ts: a database connected via Vercel's native Neon
// integration sets DATABASE_URL, not POSTGRES_URL. @vercel/postgres reads
// the env var lazily per query, so setting it here (before any query runs)
// is sufficient even though this import is hoisted above it.
if (!process.env.POSTGRES_URL && process.env.DATABASE_URL) {
  process.env.POSTGRES_URL = process.env.DATABASE_URL;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(__dirname, "..", "schema.sql");
const schema = readFileSync(schemaPath, "utf8");

const statements = schema
  .split(";")
  .map((s) => s.trim())
  .filter(Boolean);

for (const statement of statements) {
  await sql.query(statement);
}

console.log(`Applied ${statements.length} statement(s) from schema.sql`);
process.exit(0);
