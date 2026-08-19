import type { VercelRequest, VercelResponse } from "@vercel/node";
import { AuthError } from "./auth";

// Mobile apps don't send an Origin header the way browsers do, but `expo start --web`
// runs in one, so keep CORS wide open — auth is via Bearer token, never cookies, so
// there's nothing for a third-party origin to steal by making a request here.
function applyCors(res: VercelResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

export function withHandler(fn: (req: VercelRequest, res: VercelResponse) => Promise<void>) {
  return async (req: VercelRequest, res: VercelResponse) => {
    applyCors(res);
    if (req.method === "OPTIONS") { res.status(204).end(); return; }
    try {
      await fn(req, res);
    } catch (err) {
      if (err instanceof AuthError) { res.status(401).json({ error: err.message }); return; }
      const message = err instanceof Error ? err.message : "Unexpected server error.";
      console.error(err);
      res.status(500).json({ error: message });
    }
  };
}

export function readJsonBody<T>(req: VercelRequest): T {
  // @vercel/node auto-parses JSON bodies for Content-Type: application/json.
  return req.body as T;
}
