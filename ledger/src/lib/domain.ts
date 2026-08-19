// Pure business logic and constants, ported 1:1 from fitness-tracker-reference.jsx.
// No UI, no storage — safe to unit test and safe to reuse from both the app and any scripts.

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const MOTIVATIONAL_PHRASES = [
  "Logged. Nice work.",
  "That's in the books.",
  "Solid effort — logged.",
  "Another one down.",
  "Consistency wins. Logged.",
  "Good session. Keep it up.",
  "Logged. On to the next one.",
];
export function randomMotivation(): string {
  return MOTIVATIONAL_PHRASES[Math.floor(Math.random() * MOTIVATIONAL_PHRASES.length)];
}

export const MUSCLE_GROUPS = [
  { id: "chest", label: "Chest", color: "#EA6A3C" },
  { id: "back", label: "Back", color: "#7D9FC2" },
  { id: "legs", label: "Legs", color: "#8CAD7E" },
  { id: "shoulders", label: "Shoulders", color: "#E0B458" },
  { id: "arms", label: "Arms", color: "#B34E28" },
  { id: "core", label: "Core", color: "#A69C89" },
] as const;

export const RUN_TYPES = [
  { id: "easy", label: "Easy", color: "#8CAD7E" },
  { id: "tempo", label: "Tempo", color: "#EA6A3C" },
  { id: "long", label: "Long", color: "#7D9FC2" },
  { id: "interval", label: "Interval", color: "#B34E28" },
  { id: "race", label: "Race", color: "#E0B458" },
] as const;

export const MEALS = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snack" },
] as const;

export const SERVING_UNITS = ["g", "ml", "piece"] as const;

export const ACTIVITY_LEVELS = [
  { id: "sedentary", label: "Sedentary", desc: "Little to no exercise", mult: 1.2 },
  { id: "light", label: "Lightly Active", desc: "Light exercise 1-3 days/wk", mult: 1.375 },
  { id: "moderate", label: "Moderately Active", desc: "Moderate exercise 3-5 days/wk", mult: 1.55 },
  { id: "active", label: "Very Active", desc: "Hard exercise 6-7 days/wk", mult: 1.725 },
  { id: "athlete", label: "Athlete", desc: "Training 2x/day, endurance work", mult: 1.9 },
] as const;

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
export function startOfWeek(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  const idx = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - idx);
  return d.toISOString().slice(0, 10);
}
export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
export function fmtDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function lbToKg(lb: number): number { return lb * 0.453592; }
export function kgToLb(kg: number): number { return kg / 0.453592; }
export function inToCm(inch: number): number { return inch * 2.54; }
export function cmToIn(cm: number): number { return cm / 2.54; }

export type Sex = "male" | "female";
export type ActivityLevelId = (typeof ACTIVITY_LEVELS)[number]["id"];

export interface TargetsInput {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  goalWeightKg?: number | null;
  activityLevel: ActivityLevelId;
}
export interface Targets {
  bmr: number;
  tdee: number;
  calorieTarget: number;
  proteinTarget: number;
  fiberTarget: number;
  dailyAdjustment: number;
}

// Mifflin-St Jeor BMR -> TDEE -> goal-adjusted calorie target, with macros split from that.
export function calculateTargets({ sex, age, heightCm, weightKg, goalWeightKg, activityLevel }: TargetsInput): Targets {
  const bmr = sex === "male"
    ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
    : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  const activityMult = (ACTIVITY_LEVELS.find((a) => a.id === activityLevel) || ACTIVITY_LEVELS[2]).mult;
  const tdee = bmr * activityMult;

  const weightDiffKg = (goalWeightKg ?? weightKg) - weightKg;
  // ~7700 kcal per kg of bodyweight; cap the daily adjustment at a safe +/-500 kcal
  let dailyAdjustment = weightDiffKg !== 0 ? (weightDiffKg * 7700) / 60 : 0; // spread over ~60 days as a reasonable pace
  dailyAdjustment = Math.max(-500, Math.min(500, dailyAdjustment));

  const calorieTarget = Math.round(tdee + dailyAdjustment);
  const proteinTarget = Math.round(weightKg * 2); // ~2g/kg, solid for a strength+endurance athlete
  const fiberTarget = Math.round((calorieTarget / 1000) * 14); // standard guideline: ~14g fiber per 1000 kcal

  return { bmr: Math.round(bmr), tdee: Math.round(tdee), calorieTarget, proteinTarget, fiberTarget, dailyAdjustment: Math.round(dailyAdjustment) };
}
