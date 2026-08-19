import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sql } from "../../lib/db";
import { requireUser } from "../../lib/auth";
import { withHandler } from "../../lib/handler";

export default withHandler(async (req: VercelRequest, res: VercelResponse) => {
  const claims = requireUser(req);

  if (req.method === "GET") {
    const rows = await sql`SELECT * FROM diet_plans WHERE user_id = ${claims.sub}`;
    if (!rows[0]) { res.status(200).json(null); return; }
    res.status(200).json({ ...rows[0].plan_json, savedAt: new Date(rows[0].saved_at).getTime() });
    return;
  }

  if (req.method === "DELETE") {
    await sql`DELETE FROM diet_plans WHERE user_id = ${claims.sub}`;
    res.status(204).end();
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
});
