import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sql } from "../../lib/db";
import { requireUser } from "../../lib/auth";
import { withHandler, readJsonBody } from "../../lib/handler";

function toJson(row: any) {
  return {
    id: row.id,
    date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date).slice(0, 10),
    weight: Number(row.weight_lb),
    note: row.note,
    loggedAt: new Date(row.logged_at).getTime(),
  };
}

interface Body { date?: string; weight?: number; note?: string; }

export default withHandler(async (req: VercelRequest, res: VercelResponse) => {
  const claims = requireUser(req);
  const idParam = req.query.id;
  const id = Array.isArray(idParam) ? idParam[0] : idParam;

  if (!id) {
    if (req.method === "GET") {
      const rows = await sql`SELECT * FROM weight_checkins WHERE user_id = ${claims.sub} ORDER BY date DESC`;
      res.status(200).json(rows.map(toJson));
      return;
    }
    if (req.method === "POST") {
      const b = readJsonBody<Body>(req);
      const rows = await sql`
        INSERT INTO weight_checkins (user_id, date, weight_lb, note)
        VALUES (${claims.sub}, ${b.date}, ${b.weight}, ${b.note})
        RETURNING *
      `;
      res.status(201).json(toJson(rows[0]));
      return;
    }
  } else {
    if (req.method === "PUT") {
      const b = readJsonBody<Body>(req);
      const rows = await sql`
        UPDATE weight_checkins SET
          date = COALESCE(${b.date}, date),
          weight_lb = COALESCE(${b.weight}, weight_lb),
          note = COALESCE(${b.note}, note)
        WHERE id = ${id} AND user_id = ${claims.sub}
        RETURNING *
      `;
      if (!rows[0]) { res.status(404).json({ error: "Not found" }); return; }
      res.status(200).json(toJson(rows[0]));
      return;
    }
    if (req.method === "DELETE") {
      await sql`DELETE FROM weight_checkins WHERE id = ${id} AND user_id = ${claims.sub}`;
      res.status(204).end();
      return;
    }
  }

  res.status(405).json({ error: "Method not allowed" });
});
