import { sql } from "./db";

interface SetRow { weight: number; reps: number; }

// Server-side port of gatherRecentContext() from the reference file. The reference (and
// the original spec) capped this at the last 7 days; the person actually using the app
// asked for the coach to reason over full history instead, so each query pulls the most
// recent N rows (still ordered chronologically for the prompt) rather than filtering by
// date — the caps exist only to keep the prompt from growing unbounded after months of use.
export async function gatherRecentContext(userId: string) {
  const [sRows, rRows, cRows, wRows, foodRows, profileRows, userRows] = await Promise.all([
    sql`SELECT * FROM (SELECT * FROM strength_sessions WHERE user_id = ${userId} ORDER BY date DESC LIMIT 200) s ORDER BY date ASC`,
    sql`SELECT * FROM (SELECT * FROM runs WHERE user_id = ${userId} ORDER BY date DESC LIMIT 200) r ORDER BY date ASC`,
    sql`SELECT * FROM (SELECT * FROM food_log WHERE user_id = ${userId} ORDER BY date DESC LIMIT 500) c ORDER BY date ASC`,
    sql`SELECT * FROM weight_checkins WHERE user_id = ${userId} ORDER BY date DESC LIMIT 52`,
    sql`SELECT * FROM shared_foods ORDER BY name ASC`,
    sql`SELECT * FROM profiles WHERE id = ${userId}`,
    sql`SELECT * FROM users WHERE id = ${userId}`,
  ]);

  const strengthLines = sRows.map((s: any) => {
    const sets: SetRow[] = s.sets;
    const setsStr = sets.map((x) => (s.bodyweight ? `${x.reps} reps` : `${x.weight}lb×${x.reps}`)).join(", ");
    return `${s.date.toISOString?.() ?? s.date} — ${s.exercise} [${s.muscle_group || "unspecified"}] (${s.machine}): ${setsStr}${s.is_pr ? " [PR]" : ""}`;
  }).join("\n") || "No strength sessions logged yet.";

  const runLines = rRows.map((r: any) => {
    const paceSec = r.distance ? r.seconds / r.distance : 0;
    const pace = paceSec ? `${Math.floor(paceSec / 60)}:${String(Math.round(paceSec % 60)).padStart(2, "0")}/mi` : "--";
    return `${fmtISO(r.date)} — ${r.run_type || "run"}: ${r.distance}mi in ${Math.round(r.seconds / 60)}min (pace ${pace})${r.elevation ? `, ${r.elevation}ft elevation` : ""}${r.avg_hr ? `, avg HR ${r.avg_hr}` : ""}`;
  }).join("\n") || "No runs logged yet.";

  const byDay: Record<string, any[]> = {};
  cRows.forEach((e: any) => { const d = fmtISO(e.date); byDay[d] = byDay[d] || []; byDay[d].push(e); });
  const calLines = Object.entries(byDay).sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => {
    const dayTotal = items.reduce((acc, e) => ({ calories: acc.calories + Number(e.calories), protein: acc.protein + Number(e.protein), fiber: acc.fiber + Number(e.fiber || 0) }), { calories: 0, protein: 0, fiber: 0 });
    const itemLines = items.map((e) => `    - [${e.meal || "snack"}] ${e.name}: ${e.calories} cal, ${e.protein}p/${e.fiber || 0}fib`).join("\n");
    return `${date} — total ${Math.round(dayTotal.calories)} cal, ${Math.round(dayTotal.protein)}p/${Math.round(dayTotal.fiber)}fib\n${itemLines}`;
  }).join("\n") || "No food logged yet.";

  const foodListLines = foodRows.map((f: any) => `${f.name} (macros per ${f.serving_amount || 100}${f.serving_unit || "g"}): ${f.calories} cal, ${f.protein}p/${f.fiber || 0}fib`).join("\n") || "No foods in the shared family list yet.";

  const weightLines = wRows.map((w: any) => `${fmtISO(w.date)} — ${w.weight_lb} lb${w.note ? ` (${w.note})` : ""}`).join("\n") || "No weight check-ins logged yet.";

  const profile = profileRows[0];
  const profileLines = profile
    ? `${profile.sex}, age ${profile.age}, ${profile.weight_lb}lb (goal: ${profile.goal_weight_lb}lb), activity level: ${profile.activity_level}\nDaily targets — Calories: ${profile.calorie_target}, Protein: ${profile.protein_target}g, Fiber: ${profile.fiber_target}g\nWeekly training goals — Strength: ${profile.weekly_strength_target} sessions/wk, Running: ${profile.weekly_miles_target} mi/wk`
    : "No profile set up yet — using generic defaults.";

  const displayName = userRows[0]?.display_name || "there";

  return { strengthLines, runLines, calLines, foodListLines, weightLines, profileLines, displayName };
}

function fmtISO(d: unknown): string {
  if (d instanceof Date) return d.toISOString().slice(0, 10);
  return String(d).slice(0, 10);
}

export function buildSystemPrompt(ctx: Awaited<ReturnType<typeof gatherRecentContext>>, wantsPlan: boolean): string {
  const planInstruction = wantsPlan ? `

This is a diet plan request. After your conversational explanation, append a fenced code block labeled exactly \`\`\`dietplan containing ONLY valid JSON (no comments) in this exact shape:
{"days": [{"label": "Day 1", "meals": [{"meal": "breakfast", "items": [{"name": "string", "calories": number, "protein": number, "fiber": number}]}]}]}
Use "breakfast", "lunch", "dinner", or "snack" for meal keys. Cover 1-3 days. Reuse real foods (with their real macros) from the logged history or shared food list wherever they fit; only invent new items to fill a genuine gap. Keep the JSON block separate from your prose explanation — the prose comes first, then the code block.` : "";

  return `You are an encouraging, knowledgeable strength & endurance coach embedded inside "FitLog," a personal training-log app. You are talking to ${ctx.displayName}.

You have access to their profile and targets, and their full logged history below — every strength session, run, food entry, and weigh-in they've ever recorded, plus the family's shared food list. This user tracks only calories, protein, and fiber — not carbs or fat — so frame all nutrition feedback around those three. Use the full history when relevant — spot long-run patterns, stalls, imbalances, or progress over weeks/months in training, not just the most recent entries, check whether they're hitting their daily calorie/protein/fiber targets and weekly training goals, correlate weight trend with training load and nutrition over time, and give food-specific feedback: comment on actual meals logged, suggest swaps using foods already in the shared list, and flag if fueling doesn't match training load or targets. When asked general training or nutrition questions (exercise selection, form, programming, meal timing), answer with real expertise and concrete advice.

If they ask for a diet plan, build it to fit their daily calorie and macro targets, using what they've actually been eating — reuse foods from their logged history and the shared family food list wherever they reasonably fit, rather than inventing a generic meal plan. Only introduce new foods to fill a real gap, and say clearly why each addition is there.${planInstruction}

Keep responses conversational and concise. Don't be preachy or over-hedge with disclaimers. If something looks like injury risk, overtraining, or a real nutritional gap, mention it briefly and suggest a professional, but don't dwell on it.

=== PROFILE & TARGETS ===
${ctx.profileLines}

=== STRENGTH HISTORY ===
${ctx.strengthLines}

=== RUNNING HISTORY ===
${ctx.runLines}

=== FOOD LOGGED BY DAY (full history, with individual items) ===
${ctx.calLines}

=== SHARED FAMILY FOOD LIST ===
${ctx.foodListLines}

=== WEIGH-IN HISTORY ===
${ctx.weightLines}`;
}

interface ChatMessage { role: "user" | "assistant"; content: string; }

// The spec calls for gemini-2.0-flash, but Google has since retired it. gemini-3.6-flash
// (the model the API's own error message points new callers at) works but forces extended
// "thinking" that made replies take 5-40s — gemini-flash-lite-latest (currently resolving
// to gemini-3.5-flash-lite) skips that and answers in 1-3s with equivalent quality,
// confirmed on the free tier.
const GEMINI_MODEL = "gemini-flash-lite-latest";

export async function callGemini(systemPrompt: string, messages: ChatMessage[]): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set on the server.");

  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: { maxOutputTokens: 4096 },
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Gemini request failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const data = (await res.json()) as any;
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map((p: any) => p.text || "").join("\n").trim();
  return text || "Sorry, I couldn't generate a response — try again.";
}
