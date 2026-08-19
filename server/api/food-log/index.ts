import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sql } from "../../lib/db";
import { requireUser } from "../../lib/auth";
import { withHandler, readJsonBody } from "../../lib/handler";

function toJson(row: any) {
  return {
    id: row.id,
    date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date).slice(0, 10),
    foodId: row.food_id,
    name: row.name,
    calories: Number(row.calories),
    protein: Number(row.protein),
    fiber: Number(row.fiber),
    loggedAmount: row.logged_amount != null ? Number(row.logged_amount) : undefined,
    loggedUnit: row.logged_unit,
    meal: row.meal,
    loggedAt: new Date(row.logged_at).getTime(),
  };
}

interface Body {
  date?: string; foodId?: string | null; name?: string; calories?: number; protein?: number; fiber?: number;
  loggedAmount?: number; loggedUnit?: string; meal?: string;
}

export default withHandler(async (req: VercelRequest, res: VercelResponse) => {
  const claims = requireUser(req);
  const idParam = req.query.id;
  const id = Array.isArray(idParam) ? idParam[0] : idParam;

  if (!id) {
    if (req.method === "GET") {
      const rows = await sql`SELECT * FROM food_log WHERE user_id = ${claims.sub} ORDER BY date DESC`;
      res.status(200).json(rows.map(toJson));
      return;
    }
    if (req.method === "POST") {
      const b = readJsonBody<Body>(req);
      const rows = await sql`
        INSERT INTO food_log (user_id, date, food_id, name, calories, protein, fiber, logged_amount, logged_unit, meal)
        VALUES (${claims.sub}, ${b.date}, ${b.foodId ?? null}, ${b.name}, ${b.calories}, ${b.protein}, ${b.fiber}, ${b.loggedAmount ?? null}, ${b.loggedUnit ?? null}, ${b.meal})
        RETURNING *
      `;
      res.status(201).json(toJson(rows[0]));
      return;
    }
  } else {
    if (req.method === "PUT") {
      const b = readJsonBody<Body>(req);
      const rows = await sql`
        UPDATE food_log SET
          name = COALESCE(${b.name}, name),
          calories = COALESCE(${b.calories}, calories),
          protein = COALESCE(${b.protein}, protein),
          fiber = COALESCE(${b.fiber}, fiber)
        WHERE id = ${id} AND user_id = ${claims.sub}
        RETURNING *
      `;
      if (!rows[0]) { res.status(404).json({ error: "Not found" }); return; }
      res.status(200).json(toJson(rows[0]));
      return;
    }
    if (req.method === "DELETE") {
      await sql`DELETE FROM food_log WHERE id = ${id} AND user_id = ${claims.sub}`;
      res.status(204).end();
      return;
    }
  }

  res.status(405).json({ error: "Method not allowed" });
});
