import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sql } from "../../lib/db";
import { requireUser } from "../../lib/auth";
import { withHandler, readJsonBody } from "../../lib/handler";

// List/create at /api/strength, update/delete at /api/strength?id=... — a query param
// rather than a path segment (Vercel's file router only matches [[...id]] when a segment
// is actually present, not the bare route) — keeps this whole resource as one function,
// see api/auth/[action].ts for why that matters on the Hobby plan.

function toJson(row: any) {
  return {
    id: row.id,
    date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date).slice(0, 10),
    exercise: row.exercise,
    machine: row.machine,
    muscleGroup: row.muscle_group,
    bodyweight: row.bodyweight,
    sets: row.sets,
    isPR: row.is_pr,
    loggedAt: new Date(row.logged_at).getTime(),
  };
}

interface Body {
  date?: string; exercise?: string; machine?: string; muscleGroup?: string; bodyweight?: boolean;
  sets?: { weight: number; reps: number }[]; isPR?: boolean;
}

export default withHandler(async (req: VercelRequest, res: VercelResponse) => {
  const claims = requireUser(req);
  const idParam = req.query.id;
  const id = Array.isArray(idParam) ? idParam[0] : idParam;

  if (!id) {
    if (req.method === "GET") {
      const rows = await sql`SELECT * FROM strength_sessions WHERE user_id = ${claims.sub} ORDER BY date DESC`;
      res.status(200).json(rows.map(toJson));
      return;
    }
    if (req.method === "POST") {
      const b = readJsonBody<Body>(req);
      const rows = await sql`
        INSERT INTO strength_sessions (user_id, date, exercise, machine, muscle_group, bodyweight, sets, is_pr)
        VALUES (${claims.sub}, ${b.date}, ${b.exercise}, ${b.machine}, ${b.muscleGroup}, ${b.bodyweight}, ${JSON.stringify(b.sets)}::jsonb, ${b.isPR})
        RETURNING *
      `;
      res.status(201).json(toJson(rows[0]));
      return;
    }
  } else {
    if (req.method === "PUT") {
      const b = readJsonBody<Body>(req);
      const rows = await sql`
        UPDATE strength_sessions SET
          date = COALESCE(${b.date}, date),
          exercise = COALESCE(${b.exercise}, exercise),
          machine = COALESCE(${b.machine}, machine),
          muscle_group = COALESCE(${b.muscleGroup}, muscle_group),
          bodyweight = COALESCE(${b.bodyweight}, bodyweight),
          sets = COALESCE(${b.sets ? JSON.stringify(b.sets) : null}::jsonb, sets),
          is_pr = COALESCE(${b.isPR}, is_pr)
        WHERE id = ${id} AND user_id = ${claims.sub}
        RETURNING *
      `;
      if (!rows[0]) { res.status(404).json({ error: "Not found" }); return; }
      res.status(200).json(toJson(rows[0]));
      return;
    }
    if (req.method === "DELETE") {
      await sql`DELETE FROM strength_sessions WHERE id = ${id} AND user_id = ${claims.sub}`;
      res.status(204).end();
      return;
    }
  }

  res.status(405).json({ error: "Method not allowed" });
});
