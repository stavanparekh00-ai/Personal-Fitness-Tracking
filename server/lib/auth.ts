import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import type { VercelRequest } from "@vercel/node";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error("JWT_SECRET is not set");

export interface JwtPayload {
  sub: string; // user id
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET as string, { expiresIn: "180d" });
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export class AuthError extends Error {}

// Pulls the bearer token off the request and verifies it — the app-level stand-in for
// Supabase's auth.uid(): every handler calls this first, then filters all queries by
// the returned user id so users only ever see their own rows.
export function requireUser(req: VercelRequest): JwtPayload {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) throw new AuthError("Missing or invalid Authorization header.");
  const token = header.slice("Bearer ".length);
  try {
    return jwt.verify(token, JWT_SECRET as string) as JwtPayload;
  } catch {
    throw new AuthError("Invalid or expired session — please log in again.");
  }
}
