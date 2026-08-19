import type { VercelRequest, VercelResponse } from "@vercel/node";
import { sql } from "../../lib/db";
import { requireUser } from "../../lib/auth";
import { withHandler, readJsonBody } from "../../lib/handler";
import { gatherRecentContext, buildSystemPrompt, callGemini } from "../../lib/gemini";

interface ChatMessage { role: "user" | "assistant"; content: string; }
interface Body { messages: ChatMessage[]; wantsPlan?: boolean; }

export default withHandler(async (req: VercelRequest, res: VercelResponse) => {
  if (req.method !== "POST") { res.status(405).json({ error: "Method not allowed" }); return; }
  const claims = requireUser(req);
  const { messages, wantsPlan = false } = readJsonBody<Body>(req);
  if (!Array.isArray(messages) || messages.length === 0) { res.status(400).json({ error: "No messages provided." }); return; }

  const ctx = await gatherRecentContext(claims.sub);
  const systemPrompt = buildSystemPrompt(ctx, wantsPlan);
  let replyText = await callGemini(systemPrompt, messages);

  let planSaved = false;
  const planMatch = replyText.match(/```dietplan\s*([\s\S]*?)```/);
  if (planMatch) {
    try {
      const parsed = JSON.parse(planMatch[1].trim());
      if (parsed && Array.isArray(parsed.days)) {
        await sql`
          INSERT INTO diet_plans (user_id, plan_json, saved_at)
          VALUES (${claims.sub}, ${JSON.stringify(parsed)}::jsonb, now())
          ON CONFLICT (user_id) DO UPDATE SET plan_json = EXCLUDED.plan_json, saved_at = now()
        `;
        planSaved = true;
      }
    } catch {
      // malformed dietplan JSON from the model — fall through and just show the prose reply
    }
    replyText = replyText.replace(/```dietplan\s*[\s\S]*?```/, "").trim();
  }

  res.status(200).json({ reply: replyText, planSaved });
});
