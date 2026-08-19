import { neon } from "@neondatabase/serverless";

// Neon's HTTP driver — works in any serverless/edge runtime without holding a TCP connection open.
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set");
}
export const sql = neon(process.env.DATABASE_URL);
