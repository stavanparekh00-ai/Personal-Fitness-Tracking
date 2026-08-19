import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sql } from "../../lib/db";
import { comparePassword, hashPassword, requireUser, signToken } from "../../lib/auth";
import { withHandler, readJsonBody } from "../../lib/handler";

// Vercel's Hobby plan caps a deployment at 12 serverless functions — this file folds
// signup/login/me into one function (keyed on the [action] path segment) instead of three,
// to stay well under that limit alongside the rest of the API.
//
// Login is name + password only, no email — `username` is a lowercased, normalized form
// of the name used for uniqueness/lookup, `display_name` keeps the name as typed for the UI.

interface SignupBody { name: string; password: string; }
interface LoginBody { name: string; password: string; }

async function handleSignup(req: VercelRequest, res: VercelResponse) {
  const { name, password } = readJsonBody<SignupBody>(req);
  const displayName = (name || "").trim();
  const username = displayName.toLowerCase();
  if (!displayName) { res.status(400).json({ error: "Enter your name." }); return; }
  if (!password || password.length < 6) { res.status(400).json({ error: "Password must be at least 6 characters." }); return; }

  const existing = await sql`SELECT id FROM users WHERE username = ${username}`;
  if (existing.length > 0) { res.status(409).json({ error: "That name is already taken — try logging in instead." }); return; }

  const passwordHash = await hashPassword(password);
  const rows = await sql`
    INSERT INTO users (username, display_name, password_hash)
    VALUES (${username}, ${displayName}, ${passwordHash})
    RETURNING id, display_name
  `;
  const user = rows[0];
  const token = signToken({ sub: user.id });
  res.status(201).json({ token, user: { id: user.id, displayName: user.display_name } });
}

async function handleLogin(req: VercelRequest, res: VercelResponse) {
  const { name, password } = readJsonBody<LoginBody>(req);
  const username = (name || "").trim().toLowerCase();
  if (!username || !password) { res.status(400).json({ error: "Enter your name and password." }); return; }

  const rows = await sql`SELECT id, display_name, password_hash FROM users WHERE username = ${username}`;
  const user = rows[0];
  if (!user) { res.status(401).json({ error: "No account with that name." }); return; }
  const ok = await comparePassword(password, user.password_hash);
  if (!ok) { res.status(401).json({ error: "Wrong password." }); return; }

  const token = signToken({ sub: user.id });
  res.status(200).json({ token, user: { id: user.id, displayName: user.display_name } });
}

async function handleMe(req: VercelRequest, res: VercelResponse) {
  const claims = requireUser(req);
  const rows = await sql`SELECT id, display_name FROM users WHERE id = ${claims.sub}`;
  const user = rows[0];
  if (!user) { res.status(401).json({ error: "Account no longer exists." }); return; }
  res.status(200).json({ user: { id: user.id, displayName: user.display_name } });
}

export default withHandler(async (req: VercelRequest, res: VercelResponse) => {
  const action = req.query.action as string;

  if (action === "signup" && req.method === "POST") return handleSignup(req, res);
  if (action === "login" && req.method === "POST") return handleLogin(req, res);
  if (action === "me" && req.method === "GET") return handleMe(req, res);

  res.status(404).json({ error: "Not found" });
});
