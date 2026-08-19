import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sql } from "../../lib/db";
import { requireUser } from "../../lib/auth";
import { withHandler, readJsonBody } from "../../lib/handler";

// Shared family food list: readable/writable by every authenticated account in the
// project (not scoped to user_id) — the deliberate "no invite-only family group" decision.

function toJson(row: any) {
  return {
    id: row.id,
    name: row.name,
    servingAmount: Number(row.serving_amount),
    servingUnit: row.serving_unit,
    calories: Number(row.calories),
    protein: Number(row.protein),
    fiber: Number(row.fiber),
    addedBy: row.added_by_name || undefined,
  };
}

interface Body { name?: string; servingAmount?: number; servingUnit?: string; calories?: number; protein?: number; fiber?: number; }

export default withHandler(async (req: VercelRequest, res: VercelResponse) => {
  const claims = requireUser(req);
  const idParam = req.query.id;
  const id = Array.isArray(idParam) ? idParam[0] : idParam;

  if (!id) {
    if (req.method === "GET") {
      const rows = await sql`
        SELECT f.*, u.display_name AS added_by_name
        FROM shared_foods f LEFT JOIN users u ON u.id = f.added_by
        ORDER BY f.name ASC
      `;
      res.status(200).json(rows.map(toJson));
      return;
    }
    if (req.method === "POST") {
      const b = readJsonBody<Body>(req);
      const rows = await sql`
        INSERT INTO shared_foods (name, serving_amount, serving_unit, calories, protein, fiber, added_by)
        VALUES (${b.name}, ${b.servingAmount}, ${b.servingUnit}, ${b.calories}, ${b.protein}, ${b.fiber}, ${claims.sub})
        RETURNING *, (SELECT display_name FROM users WHERE id = ${claims.sub}) AS added_by_name
      `;
      res.status(201).json(toJson(rows[0]));
      return;
    }
  } else {
    if (req.method === "PUT") {
      const b = readJsonBody<Body>(req);
      const rows = await sql`
        UPDATE shared_foods SET
          name = COALESCE(${b.name}, name),
          serving_amount = COALESCE(${b.servingAmount}, serving_amount),
          serving_unit = COALESCE(${b.servingUnit}, serving_unit),
          calories = COALESCE(${b.calories}, calories),
          protein = COALESCE(${b.protein}, protein),
          fiber = COALESCE(${b.fiber}, fiber)
        WHERE id = ${id}
        RETURNING *, (SELECT display_name FROM users WHERE id = shared_foods.added_by) AS added_by_name
      `;
      if (!rows[0]) { res.status(404).json({ error: "Not found" }); return; }
      res.status(200).json(toJson(rows[0]));
      return;
    }
    if (req.method === "DELETE") {
      await sql`DELETE FROM shared_foods WHERE id = ${id}`;
      res.status(204).end();
      return;
    }
  }

  res.status(405).json({ error: "Method not allowed" });
});
