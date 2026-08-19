export interface AuthUser {
  id: string;
  displayName: string;
}

export interface Profile {
  sex: "male" | "female";
  age: number;
  heightCm: number;
  weightLb: number;
  goalWeightLb: number;
  activityLevel: string;
  weeklyStrengthTarget: number;
  weeklyMilesTarget: number;
  calorieTarget: number;
  proteinTarget: number;
  fiberTarget: number;
  onboardingSkipped?: boolean;
}

export interface SetRow {
  weight: number;
  reps: number;
}

export interface StrengthSession {
  id: string;
  date: string;
  exercise: string;
  machine: string;
  muscleGroup: string;
  bodyweight: boolean;
  sets: SetRow[];
  isPR: boolean;
  loggedAt: number;
}

export interface RunEntry {
  id: string;
  date: string;
  distance: number;
  seconds: number;
  runType: string;
  elevation: number;
  avgHR: number;
  notes: string;
  loggedAt: number;
}

export interface WeightEntry {
  id: string;
  date: string;
  weight: number;
  note: string;
  loggedAt: number;
}

export interface SharedFood {
  id: string;
  name: string;
  servingAmount: number;
  servingUnit: "g" | "ml" | "piece";
  calories: number;
  protein: number;
  fiber: number;
  addedBy?: string;
}

export interface FoodLogEntry {
  id: string;
  date: string;
  foodId: string | null;
  name: string;
  calories: number;
  protein: number;
  fiber: number;
  loggedAmount?: number;
  loggedUnit?: string;
  meal: "breakfast" | "lunch" | "dinner" | "snack";
  loggedAt: number;
}

export interface DietPlanItem {
  name: string;
  calories: number;
  protein: number;
  fiber: number;
}
export interface DietPlanMealBlock {
  meal: string;
  items: DietPlanItem[];
}
export interface DietPlanDay {
  label: string;
  meals: DietPlanMealBlock[];
}
export interface DietPlan {
  days: DietPlanDay[];
  savedAt?: number;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}
