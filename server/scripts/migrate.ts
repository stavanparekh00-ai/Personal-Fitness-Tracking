// One-off script: applies schema.sql to the Neon database at DATABASE_URL.
// Run with: DATABASE_URL=postgres://... npx tsx scripts/migrate.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("Set DATABASE_URL first.");
    process.exit(1);
  }
  const sql = readFileSync(join(__dirname, "..", "schema.sql"), "utf8");
  const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    await client.query(sql);
    console.log("Schema applied successfully.");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
