import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sql } from "../../lib/db";
import { requireUser } from "../../lib/auth";
import { withHandler, readJsonBody } from "../../lib/handler";

function toJson(row: any) {
  return {
    id: row.id,
    date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date).slice(0, 10),
    distance: Number(row.distance),
    seconds: row.seconds,
    runType: row.run_type,
    elevation: Number(row.elevation),
    avgHR: row.avg_hr,
    effort: row.effort,
    notes: row.notes,
    loggedAt: new Date(row.logged_at).getTime(),
  };
}

interface Body { date?: string; distance?: number; seconds?: number; runType?: string; elevation?: number; avgHR?: number; effort?: number; notes?: string; }

export default withHandler(async (req: VercelRequest, res: VercelResponse) => {
  const claims = requireUser(req);
  const idParam = req.query.id;
  const id = Array.isArray(idParam) ? idParam[0] : idParam;

  if (!id) {
    if (req.method === "GET") {
      const rows = await sql`SELECT * FROM runs WHERE user_id = ${claims.sub} ORDER BY date DESC`;
      res.status(200).json(rows.map(toJson));
      return;
    }
    if (req.method === "POST") {
      const b = readJsonBody<Body>(req);
      const rows = await sql`
        INSERT INTO runs (user_id, date, distance, seconds, run_type, elevation, avg_hr, effort, notes)
        VALUES (${claims.sub}, ${b.date}, ${b.distance}, ${b.seconds}, ${b.runType}, ${b.elevation}, ${b.avgHR}, ${b.effort ?? null}, ${b.notes})
        RETURNING *
      `;
      res.status(201).json(toJson(rows[0]));
      return;
    }
  } else {
    if (req.method === "PUT") {
      const b = readJsonBody<Body>(req);
      const rows = await sql`
        UPDATE runs SET
          date = COALESCE(${b.date}, date),
          distance = COALESCE(${b.distance}, distance),
          seconds = COALESCE(${b.seconds}, seconds),
          run_type = COALESCE(${b.runType}, run_type),
          elevation = COALESCE(${b.elevation}, elevation),
          avg_hr = COALESCE(${b.avgHR}, avg_hr),
          effort = COALESCE(${b.effort ?? null}, effort),
          notes = COALESCE(${b.notes}, notes)
        WHERE id = ${id} AND user_id = ${claims.sub}
        RETURNING *
      `;
      if (!rows[0]) { res.status(404).json({ error: "Not found" }); return; }
      res.status(200).json(toJson(rows[0]));
      return;
    }
    if (req.method === "DELETE") {
      await sql`DELETE FROM runs WHERE id = ${id} AND user_id = ${claims.sub}`;
      res.status(204).end();
      return;
    }
  }

  res.status(405).json({ error: "Method not allowed" });
});
