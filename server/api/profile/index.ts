import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sql } from "../../lib/db";
import { requireUser } from "../../lib/auth";
import { withHandler, readJsonBody } from "../../lib/handler";

function toJson(row: any) {
  if (!row) return null;
  return {
    sex: row.sex,
    age: row.age,
    heightCm: Number(row.height_cm),
    weightLb: Number(row.weight_lb),
    goalWeightLb: Number(row.goal_weight_lb),
    activityLevel: row.activity_level,
    weeklyStrengthTarget: row.weekly_strength_target,
    weeklyMilesTarget: Number(row.weekly_miles_target),
    calorieTarget: row.calorie_target,
    proteinTarget: row.protein_target,
    fiberTarget: row.fiber_target,
    onboardingSkipped: row.onboarding_skipped,
  };
}

interface Body {
  sex: "male" | "female"; age: number; heightCm: number; weightLb: number; goalWeightLb: number;
  activityLevel: string; weeklyStrengthTarget: number; weeklyMilesTarget: number;
  calorieTarget: number; proteinTarget: number; fiberTarget: number; onboardingSkipped?: boolean;
}

export default withHandler(async (req: VercelRequest, res: VercelResponse) => {
  const claims = requireUser(req);

  if (req.method === "GET") {
    const rows = await sql`SELECT * FROM profiles WHERE id = ${claims.sub}`;
    res.status(200).json(toJson(rows[0]));
    return;
  }

  if (req.method === "PUT") {
    const b = readJsonBody<Body>(req);
    const rows = await sql`
      INSERT INTO profiles (id, sex, age, height_cm, weight_lb, goal_weight_lb, activity_level, weekly_strength_target, weekly_miles_target, calorie_target, protein_target, fiber_target, onboarding_skipped, updated_at)
      VALUES (${claims.sub}, ${b.sex}, ${b.age}, ${b.heightCm}, ${b.weightLb}, ${b.goalWeightLb}, ${b.activityLevel}, ${b.weeklyStrengthTarget}, ${b.weeklyMilesTarget}, ${b.calorieTarget}, ${b.proteinTarget}, ${b.fiberTarget}, ${b.onboardingSkipped ?? false}, now())
      ON CONFLICT (id) DO UPDATE SET
        sex = EXCLUDED.sex, age = EXCLUDED.age, height_cm = EXCLUDED.height_cm, weight_lb = EXCLUDED.weight_lb,
        goal_weight_lb = EXCLUDED.goal_weight_lb, activity_level = EXCLUDED.activity_level,
        weekly_strength_target = EXCLUDED.weekly_strength_target, weekly_miles_target = EXCLUDED.weekly_miles_target,
        calorie_target = EXCLUDED.calorie_target, protein_target = EXCLUDED.protein_target, fiber_target = EXCLUDED.fiber_target,
        onboarding_skipped = EXCLUDED.onboarding_skipped, updated_at = now()
      RETURNING *
    `;
    res.status(200).json(toJson(rows[0]));
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
});
