import { getSecureItem, setSecureItem, deleteSecureItem } from "./storage";
import type {
  AuthUser, Profile, StrengthSession, RunEntry, WeightEntry, SharedFood, FoodLogEntry, DietPlan, ChatMessage,
} from "./types";

// Backend: a small Vercel serverless API in front of Neon Postgres (see /server).
// This falls back to the known-stable deployed URL rather than relying solely on
// EXPO_PUBLIC_API_URL being inlined at bundle time — that env var reliably inlines into
// the web bundle but was observed NOT inlining into the native (Hermes) bundle produced by
// `eas update`, silently shipping an update with no backend connection. The hardcoded
// fallback means that specific failure mode can't happen again; EXPO_PUBLIC_API_URL still
// wins when it *is* present, so pointing at a different backend for local dev still works.
const FALLBACK_API_URL = "https://ledger-server-three.vercel.app";
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || FALLBACK_API_URL;

const TOKEN_KEY = "ledger_auth_token";

export async function getToken(): Promise<string | null> {
  return getSecureItem(TOKEN_KEY);
}
export async function setToken(token: string): Promise<void> {
  await setSecureItem(TOKEN_KEY, token);
}
export async function clearToken(): Promise<void> {
  await deleteSecureItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}, withAuth = true): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError(
      "The app isn't connected to a backend yet — EXPO_PUBLIC_API_URL is not set.",
      0,
    );
  }
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(options.headers as Record<string, string>) };
  if (withAuth) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch {
    throw new ApiError("Couldn't reach the server. Check your connection and try again.", 0);
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {}
    throw new ApiError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// ---------- auth ----------
export async function signup(name: string, password: string) {
  return request<{ token: string; user: AuthUser }>("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ name, password }),
  }, false);
}
export async function login(name: string, password: string) {
  return request<{ token: string; user: AuthUser }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ name, password }),
  }, false);
}
export async function me() {
  return request<{ user: AuthUser }>("/api/auth/me");
}

// ---------- profile ----------
export async function getProfile() {
  return request<Profile | null>("/api/profile");
}
export async function saveProfile(profile: Profile) {
  return request<Profile>("/api/profile", { method: "PUT", body: JSON.stringify(profile) });
}

// ---------- strength ----------
export async function listStrength() {
  return request<StrengthSession[]>("/api/strength");
}
export async function createStrength(session: Omit<StrengthSession, "id" | "loggedAt">) {
  return request<StrengthSession>("/api/strength", { method: "POST", body: JSON.stringify(session) });
}
export async function updateStrength(id: string, session: Partial<StrengthSession>) {
  return request<StrengthSession>(`/api/strength?id=${id}`, { method: "PUT", body: JSON.stringify(session) });
}
export async function deleteStrength(id: string) {
  return request<void>(`/api/strength?id=${id}`, { method: "DELETE" });
}

// ---------- runs ----------
export async function listRuns() {
  return request<RunEntry[]>("/api/runs");
}
export async function createRun(run: Omit<RunEntry, "id" | "loggedAt">) {
  return request<RunEntry>("/api/runs", { method: "POST", body: JSON.stringify(run) });
}
export async function updateRun(id: string, run: Partial<RunEntry>) {
  return request<RunEntry>(`/api/runs?id=${id}`, { method: "PUT", body: JSON.stringify(run) });
}
export async function deleteRun(id: string) {
  return request<void>(`/api/runs?id=${id}`, { method: "DELETE" });
}

// ---------- weight check-ins ----------
export async function listWeights() {
  return request<WeightEntry[]>("/api/weight");
}
export async function createWeight(entry: Omit<WeightEntry, "id" | "loggedAt">) {
  return request<WeightEntry>("/api/weight", { method: "POST", body: JSON.stringify(entry) });
}
export async function updateWeight(id: string, entry: Partial<WeightEntry>) {
  return request<WeightEntry>(`/api/weight?id=${id}`, { method: "PUT", body: JSON.stringify(entry) });
}
export async function deleteWeight(id: string) {
  return request<void>(`/api/weight?id=${id}`, { method: "DELETE" });
}

// ---------- shared foods ----------
export async function listFoods() {
  return request<SharedFood[]>("/api/foods");
}
export async function createFood(food: Omit<SharedFood, "id">) {
  return request<SharedFood>("/api/foods", { method: "POST", body: JSON.stringify(food) });
}
export async function updateFood(id: string, food: Partial<SharedFood>) {
  return request<SharedFood>(`/api/foods?id=${id}`, { method: "PUT", body: JSON.stringify(food) });
}
export async function deleteFood(id: string) {
  return request<void>(`/api/foods?id=${id}`, { method: "DELETE" });
}

// ---------- food log ----------
export async function listFoodLog() {
  return request<FoodLogEntry[]>("/api/food-log");
}
export async function createFoodLogEntry(entry: Omit<FoodLogEntry, "id" | "loggedAt">) {
  return request<FoodLogEntry>("/api/food-log", { method: "POST", body: JSON.stringify(entry) });
}
export async function updateFoodLogEntry(id: string, entry: Partial<FoodLogEntry>) {
  return request<FoodLogEntry>(`/api/food-log?id=${id}`, { method: "PUT", body: JSON.stringify(entry) });
}
export async function deleteFoodLogEntry(id: string) {
  return request<void>(`/api/food-log?id=${id}`, { method: "DELETE" });
}

// ---------- diet plan ----------
export async function getDietPlan() {
  return request<DietPlan | null>("/api/diet-plan");
}
export async function clearDietPlan() {
  return request<void>("/api/diet-plan", { method: "DELETE" });
}

// ---------- AI coach ----------
// The backend gathers the last-7-days context itself (it already has DB access) and
// calls Gemini server-side, so the client only ever sends the conversation.
export async function sendCoachMessage(messages: ChatMessage[], wantsPlan: boolean) {
  return request<{ reply: string; planSaved: boolean }>("/api/coach", {
    method: "POST",
    body: JSON.stringify({ messages, wantsPlan }),
  });
}
