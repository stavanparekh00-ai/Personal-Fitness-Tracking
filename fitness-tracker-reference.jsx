import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadialBarChart, RadialBar, PolarAngleAxis } from "recharts";
import { Dumbbell, Footprints, Utensils, TrendingUp, Plus, X, LogOut, User, Trash2, Check, Flame, Award, Mountain, HeartPulse, Timer, ChevronLeft, ChevronRight, MessageCircle, Send, Sparkles, RotateCcw, ClipboardList, Pencil, Scale, Save, Target } from "lucide-react";

// ---------- design tokens: field-notebook logbook (dark) ----------
const PAPER = "#171511";
const PAPER_HI = "#211E19";
const PAPER_DIM = "#2A2620";
const INK = "#F0EADC";
const INK_DIM = "#A69C89";
const INK_FAINT = "#726A5A";
const CARD_LINE = "#3B362C";
const RUST = "#EA6A3C";
const RUST_DIM = "#B34E28";
const SLATE = "#7D9FC2";
const MOSS = "#8CAD7E";
const GOLD = "#E0B458";

const SERIF = "'Fraunces', Georgia, serif";
const MONO = "'JetBrains Mono', 'IBM Plex Mono', monospace";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MUSCLE_GROUPS = [
  { id: "chest", label: "Chest", color: RUST },
  { id: "back", label: "Back", color: SLATE },
  { id: "legs", label: "Legs", color: MOSS },
  { id: "shoulders", label: "Shoulders", color: GOLD },
  { id: "arms", label: "Arms", color: RUST_DIM },
  { id: "core", label: "Core", color: INK_DIM },
];
const RUN_TYPES = [
  { id: "easy", label: "Easy", color: MOSS },
  { id: "tempo", label: "Tempo", color: RUST },
  { id: "long", label: "Long", color: SLATE },
  { id: "interval", label: "Interval", color: RUST_DIM },
  { id: "race", label: "Race", color: GOLD },
];
const MEALS = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snack" },
];

function todayISO() { return new Date().toISOString().slice(0, 10); }
function startOfWeek(iso) {
  const d = new Date(iso + "T00:00:00");
  const idx = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - idx);
  return d.toISOString().slice(0, 10);
}
function addDays(iso, n) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
function fmtDate(iso) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }

const ACTIVITY_LEVELS = [
  { id: "sedentary", label: "Sedentary", desc: "Little to no exercise", mult: 1.2 },
  { id: "light", label: "Lightly Active", desc: "Light exercise 1-3 days/wk", mult: 1.375 },
  { id: "moderate", label: "Moderately Active", desc: "Moderate exercise 3-5 days/wk", mult: 1.55 },
  { id: "active", label: "Very Active", desc: "Hard exercise 6-7 days/wk", mult: 1.725 },
  { id: "athlete", label: "Athlete", desc: "Training 2x/day, endurance work", mult: 1.9 },
];

// Mifflin-St Jeor BMR -> TDEE -> goal-adjusted calorie target, with macros split from that
function calculateTargets({ sex, age, heightCm, weightKg, goalWeightKg, activityLevel }) {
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

function lbToKg(lb) { return lb * 0.453592; }
function kgToLb(kg) { return kg / 0.453592; }
function inToCm(inch) { return inch * 2.54; }
function cmToIn(cm) { return cm / 2.54; }

// ---------- storage ----------
async function safeGet(key, shared) {
  try { const r = await window.storage.get(key, shared); return r ? JSON.parse(r.value) : null; } catch { return null; }
}
async function safeSet(key, value, shared) {
  try { await window.storage.set(key, JSON.stringify(value), shared); return true; } catch { return false; }
}
async function safeList(prefix, shared) {
  try { const r = await window.storage.list(prefix, shared); return r ? r.keys : []; } catch { return []; }
}
async function safeDelete(key, shared) { try { await window.storage.delete(key, shared); } catch {} }

// ---------- primitives ----------
function Btn({ children, onClick, variant = "primary", className = "", disabled }) {
  const base = "px-4 py-2.5 text-[13px] font-semibold tracking-wide transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed rounded-[3px]";
  const styles = {
    primary: { backgroundColor: RUST, color: PAPER_HI, boxShadow: `0 1px 0 ${RUST_DIM}` },
    ghost: { backgroundColor: "transparent", color: INK, border: `1.5px solid ${CARD_LINE}` },
    subtle: { backgroundColor: PAPER_DIM, color: INK },
    text: { backgroundColor: "transparent", color: RUST, padding: 0 },
  };
  return (
    <button onClick={onClick} disabled={disabled} className={`${base} ${className}`} style={{ ...styles[variant], fontFamily: MONO }}>
      {children}
    </button>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="flex flex-col gap-1.5 flex-1 min-w-0">
      <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>{label} {hint && <span className="font-normal normal-case tracking-normal" style={{ color: INK_FAINT }}>· {hint}</span>}</span>
      {children}
    </label>
  );
}

// small inline unit switcher, e.g. [ lb | kg ]
function UnitSwitch({ options, value, onChange }) {
  return (
    <div className="flex rounded-[3px] overflow-hidden flex-shrink-0" style={{ border: `1.5px solid ${CARD_LINE}` }}>
      {options.map((opt) => (
        <button key={opt} type="button" onClick={() => onChange(opt)} className="px-2 py-1 text-[10px] font-bold uppercase transition-colors"
          style={{ backgroundColor: value === opt ? RUST : "transparent", color: value === opt ? PAPER_HI : INK_DIM, fontFamily: MONO }}>
          {opt}
        </button>
      ))}
    </div>
  );
}

// Weight field that stores a canonical kg value but lets the person type/view in lb or kg.
// value/onChange work in kg; unit/onUnitChange control the display unit (lifted so it can be shared/persisted).
function WeightInput({ label, valueKg, onChangeKg, unit, onUnitChange, hint }) {
  const displayVal = valueKg == null || valueKg === "" ? "" : unit === "lb" ? round1(kgToLb(valueKg)) : round1(valueKg);
  const handleChange = (raw) => {
    const num = raw === "" ? null : Number(raw);
    if (num === null) { onChangeKg(null); return; }
    onChangeKg(unit === "lb" ? lbToKg(num) : num);
  };
  return (
    <label className="flex flex-col gap-1.5 flex-1 min-w-0">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>{label} {hint && <span className="font-normal normal-case tracking-normal" style={{ color: INK_FAINT }}>· {hint}</span>}</span>
        <UnitSwitch options={["lb", "kg"]} value={unit} onChange={onUnitChange} />
      </div>
      <Input value={displayVal ?? ""} onChange={(e) => handleChange(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" placeholder={unit === "lb" ? "e.g. 170" : "e.g. 77"} />
    </label>
  );
}

// Height field that stores canonical cm but lets the person type/view in ft+in or cm.
function HeightInput({ valueCm, onChangeCm, unit, onUnitChange }) {
  const totalIn = valueCm ? cmToIn(valueCm) : 0;
  const ft = Math.floor(totalIn / 12);
  const inch = Math.round(totalIn % 12);
  const [ftStr, setFtStr] = useState(valueCm ? String(ft) : "");
  const [inStr, setInStr] = useState(valueCm ? String(inch) : "");
  const [cmStr, setCmStr] = useState(valueCm ? String(Math.round(valueCm)) : "");

  useEffect(() => {
    if (valueCm == null) { setFtStr(""); setInStr(""); setCmStr(""); return; }
    const ti = cmToIn(valueCm);
    setFtStr(String(Math.floor(ti / 12)));
    setInStr(String(Math.round(ti % 12)));
    setCmStr(String(Math.round(valueCm)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit]);

  const commitFtIn = (f, i) => {
    setFtStr(f); setInStr(i);
    const fN = Number(f || 0), iN = Number(i || 0);
    onChangeCm(f === "" && i === "" ? null : inToCm(fN * 12 + iN));
  };
  const commitCm = (c) => {
    setCmStr(c);
    onChangeCm(c === "" ? null : Number(c));
  };

  return (
    <div className="flex flex-col gap-1.5 flex-1 min-w-0">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Height</span>
        <UnitSwitch options={["ft/in", "cm"]} value={unit} onChange={onUnitChange} />
      </div>
      {unit === "ft/in" ? (
        <div className="flex gap-2">
          <Input value={ftStr} onChange={(e) => commitFtIn(e.target.value.replace(/\D/g, ""), inStr)} placeholder="ft" inputMode="numeric" />
          <Input value={inStr} onChange={(e) => commitFtIn(ftStr, e.target.value.replace(/\D/g, ""))} placeholder="in" inputMode="numeric" />
        </div>
      ) : (
        <Input value={cmStr} onChange={(e) => commitCm(e.target.value.replace(/\D/g, ""))} placeholder="cm" inputMode="numeric" />
      )}
    </div>
  );
}

function round1(n) { return Math.round(n * 10) / 10; }

const inputStyle = { backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}`, color: INK, fontFamily: MONO };
function Input(props) {
  return <input {...props} className={`px-3 py-2.5 text-sm w-full outline-none rounded-[3px] transition-colors ${props.className || ""}`} style={{ ...inputStyle, ...(props.style || {}) }}
    onFocus={(e) => { e.target.style.borderColor = RUST; props.onFocus?.(e); }}
    onBlur={(e) => { e.target.style.borderColor = CARD_LINE; props.onBlur?.(e); }} />;
}

function Chip({ active, color, onClick, children }) {
  return (
    <button onClick={onClick} className="px-3 py-1.5 text-xs font-semibold rounded-full transition-all" style={{
      backgroundColor: active ? color : "transparent",
      color: active ? PAPER_HI : INK_DIM,
      border: `1.5px solid ${active ? color : CARD_LINE}`,
      fontFamily: MONO,
    }}>{children}</button>
  );
}

// small inline icon-button used on entry cards (edit/delete)
function IconBtn({ icon: Icon, onClick, color = INK_FAINT, title }) {
  return <button onClick={onClick} title={title} className="p-1.5 rounded-[3px] transition-colors hover:opacity-70" style={{ color }}><Icon size={14} /></button>;
}

// card with a stamped/torn top edge — the signature motif
function LogCard({ children, accent = CARD_LINE, style = {} }) {
  return (
    <div className="relative rounded-[4px] px-4 pt-4 pb-3.5" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}`, borderLeft: `3px solid ${accent}`, ...style }}>
      {children}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, unit, accent, sub }) {
  return (
    <div className="p-4 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}`, borderTop: `3px solid ${accent}` }}>
      <div className="flex items-center gap-1.5 mb-2">
        <Icon size={12} color={accent} />
        <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>{label}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-[26px] font-semibold" style={{ color: INK, fontFamily: SERIF }}>{value}</span>
        {unit && <span className="text-xs font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>{unit}</span>}
      </div>
      {sub && <div className="text-[11px] mt-1" style={{ color: INK_FAINT, fontFamily: MONO }}>{sub}</div>}
    </div>
  );
}

// ---------- Week Strip ----------
function WeekStrip({ weekStart, strengthDays, runDays, calorieDays, onSelectDay, selectedDay, onPrev, onNext }) {
  return (
    <div style={{ borderBottom: `1.5px solid ${CARD_LINE}`, backgroundColor: PAPER_DIM }}>
      <div className="flex items-center justify-between px-4 pt-2.5 pb-1">
        <button onClick={onPrev} className="p-1 rounded" style={{ color: INK_DIM }}><ChevronLeft size={15} /></button>
        <span className="text-[11px] font-semibold tracking-wide" style={{ color: INK_DIM, fontFamily: MONO }}>{fmtDate(weekStart).split(",")[1]} – {fmtDate(addDays(weekStart, 6)).split(",")[1]}</span>
        <button onClick={onNext} className="p-1 rounded" style={{ color: INK_DIM }}><ChevronRight size={15} /></button>
      </div>
      <div className="flex gap-0.5 px-2 pb-2">
        {DAYS.map((d, i) => {
          const iso = addDays(weekStart, i);
          const isToday = iso === todayISO();
          const isSelected = iso === selectedDay;
          const has = { s: strengthDays.has(iso), r: runDays.has(iso), c: calorieDays.has(iso) };
          const activeCount = [has.s, has.r, has.c].filter(Boolean).length;
          return (
            <button key={iso} onClick={() => onSelectDay(iso)} className="flex-1 flex flex-col items-center gap-1.5 py-2 rounded-[4px] transition-all relative"
              style={{ backgroundColor: isSelected ? PAPER_HI : "transparent", border: isSelected ? `1.5px solid ${CARD_LINE}` : "1.5px solid transparent" }}>
              {isToday && <div className="absolute top-1 w-1 h-1 rounded-full" style={{ backgroundColor: RUST }} />}
              <span className="text-[9px] uppercase tracking-[0.1em] font-semibold" style={{ color: isSelected ? INK_DIM : INK_FAINT, fontFamily: MONO }}>{d}</span>
              <span className="text-[15px] font-semibold" style={{ color: isSelected ? RUST : activeCount > 0 ? INK : INK_FAINT, fontFamily: SERIF }}>{iso.slice(8, 10)}</span>
              <div className="flex gap-0.5 h-1.5">
                <div className="w-1.5 h-1.5 rounded-full transition-colors" style={{ backgroundColor: has.s ? RUST : CARD_LINE }} />
                <div className="w-1.5 h-1.5 rounded-full transition-colors" style={{ backgroundColor: has.r ? SLATE : CARD_LINE }} />
                <div className="w-1.5 h-1.5 rounded-full transition-colors" style={{ backgroundColor: has.c ? MOSS : CARD_LINE }} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ================= LOGIN =================
function LoginScreen({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    const cleanName = name.trim().toLowerCase();
    if (!cleanName || pin.length < 4) { setError("Enter a name and a 4+ digit PIN."); return; }
    setBusy(true);
    const key = `user:${cleanName}`;
    const existing = await safeGet(key, true);
    if (mode === "signup") {
      if (existing) { setError("That name is taken. Try logging in instead."); setBusy(false); return; }
      const userRecord = { name: cleanName, displayName: name.trim(), pin, createdAt: Date.now() };
      const ok = await safeSet(key, userRecord, true);
      if (!ok) { setError("Couldn't create account — try again."); setBusy(false); return; }
      onLogin(userRecord);
    } else {
      if (!existing) { setError("No account with that name. Sign up instead."); setBusy(false); return; }
      if (existing.pin !== pin) { setError("Wrong PIN."); setBusy(false); return; }
      onLogin(existing);
    }
    setBusy(false);
  };

  return (
    <div className="min-h-full flex items-center justify-center p-6 relative overflow-hidden" style={{ backgroundColor: PAPER }}>
      <div className="absolute pointer-events-none" style={{ top: "8%", left: "50%", transform: "translateX(-50%)", width: "340px", height: "180px", opacity: 0.5 }}>
        <svg viewBox="0 0 340 180" width="340" height="180">
          {[...Array(6)].map((_, i) => (
            <line key={i} x1="0" y1={20 + i * 28} x2="340" y2={20 + i * 28} stroke={CARD_LINE} strokeWidth="1" />
          ))}
          <line x1="34" y1="0" x2="34" y2="180" stroke={RUST} strokeWidth="1" opacity="0.35" />
        </svg>
      </div>

      <div className="w-full max-w-sm relative">
        <div className="mb-9 text-center">
          <div className="inline-flex items-center gap-1.5 mb-4 px-2.5 py-1 rounded-full" style={{ border: `1.5px solid ${CARD_LINE}`, backgroundColor: PAPER_HI }}>
            <span className="text-[10px] uppercase tracking-[0.2em] font-semibold" style={{ color: RUST, fontFamily: MONO }}>Training Log</span>
          </div>
          <h1 className="text-[52px] leading-none font-semibold tracking-tight" style={{ color: INK, fontFamily: SERIF }}>Ledger</h1>
          <p className="text-sm mt-3" style={{ color: INK_DIM, fontFamily: MONO }}>strength · miles · fuel</p>
        </div>

        <div className="p-5 rounded-[6px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}`, boxShadow: "0 12px 30px -16px rgba(35,32,26,0.25)" }}>
          <div className="flex mb-5 gap-1 p-1 rounded-[4px]" style={{ backgroundColor: PAPER_DIM }}>
            {["login", "signup"].map((m) => (
              <button key={m} onClick={() => { setMode(m); setError(""); }} className="flex-1 py-2.5 text-xs font-semibold uppercase tracking-wider rounded-[3px] transition-all"
                style={{ color: mode === m ? PAPER_HI : INK_DIM, backgroundColor: mode === m ? RUST : "transparent", fontFamily: MONO }}>
                {m === "login" ? "Log In" : "New Account"}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-4">
            <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Stavan" onKeyDown={(e) => e.key === "Enter" && submit()} /></Field>
            <Field label="PIN" hint="4+ digits"><Input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="••••" type="password" inputMode="numeric" onKeyDown={(e) => e.key === "Enter" && submit()} /></Field>
            {error && <div className="text-xs font-semibold px-3 py-2 rounded-[3px]" style={{ color: RUST_DIM, backgroundColor: `${RUST}14`, fontFamily: MONO }}>{error}</div>}
            <Btn onClick={submit} disabled={busy} className="mt-1">{busy ? "..." : mode === "login" ? "Log In" : "Create Account"}</Btn>
          </div>
        </div>
        <p className="text-xs text-center mt-6" style={{ color: INK_FAINT, fontFamily: MONO }}>Family members sign up with their own name + PIN.<br />Workouts stay private; the food list is shared.</p>
      </div>
    </div>
  );
}

// ================= ONBOARDING =================
function Onboarding({ user, onComplete }) {
  const [step, setStep] = useState(0);
  const [sex, setSex] = useState("male");
  const [age, setAge] = useState("");
  const [heightUnit, setHeightUnit] = useState("ft/in");
  const [heightCm, setHeightCm] = useState(null);
  const [weightUnit, setWeightUnit] = useState("lb");
  const [weightKg, setWeightKg] = useState(null);
  const [goalWeightKg, setGoalWeightKg] = useState(null);
  const [activityLevel, setActivityLevel] = useState("moderate");
  const [weeklyStrengthTarget, setWeeklyStrengthTarget] = useState("3");
  const [weeklyMilesTarget, setWeeklyMilesTarget] = useState("10");
  const [saving, setSaving] = useState(false);

  const canCalculate = age && heightCm > 0 && weightKg;
  const effectiveGoalKg = goalWeightKg ?? weightKg;
  const targets = useMemo(() => {
    if (!canCalculate) return null;
    return calculateTargets({ sex, age: Number(age), heightCm, weightKg, goalWeightKg: effectiveGoalKg, activityLevel });
  }, [sex, age, heightCm, weightKg, effectiveGoalKg, activityLevel]);

  const [calorieOverride, setCalorieOverride] = useState(null);
  const [proteinOverride, setProteinOverride] = useState(null);
  const [fiberOverride, setFiberOverride] = useState(null);

  const finish = async () => {
    setSaving(true);
    const profile = {
      sex, age: Number(age), heightCm, weightLb: Math.round(kgToLb(weightKg || 0)), goalWeightLb: Math.round(kgToLb(effectiveGoalKg || weightKg || 0)),
      activityLevel,
      weeklyStrengthTarget: Number(weeklyStrengthTarget || 0),
      weeklyMilesTarget: Number(weeklyMilesTarget || 0),
      calorieTarget: calorieOverride ?? targets?.calorieTarget ?? 2200,
      proteinTarget: proteinOverride ?? targets?.proteinTarget ?? 150,
      fiberTarget: fiberOverride ?? targets?.fiberTarget ?? 30,
      updatedAt: Date.now(),
    };
    await safeSet(`profile:${user.name}`, profile, false);
    setSaving(false);
    onComplete(profile);
  };

  const skip = async () => {
    setSaving(true);
    const profile = {
      sex: "male", age: 30, heightCm: 175, weightLb: 170, goalWeightLb: 170, activityLevel: "moderate",
      weeklyStrengthTarget: 3, weeklyMilesTarget: 10,
      calorieTarget: 2200, proteinTarget: 150, fiberTarget: 30, updatedAt: Date.now(), skipped: true,
    };
    await safeSet(`profile:${user.name}`, profile, false);
    setSaving(false);
    onComplete(profile);
  };

  const steps = ["About You", "Goals & Targets", "Your Targets"];

  return (
    <div className="min-h-full flex items-center justify-center p-6" style={{ backgroundColor: PAPER }}>
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold" style={{ color: INK, fontFamily: SERIF }}>Welcome, {user.displayName.split(" ")[0]}</h1>
          <p className="text-sm mt-1.5" style={{ color: INK_DIM, fontFamily: MONO }}>A few quick details to set your targets</p>
        </div>

        <div className="flex gap-1 mb-6">
          {steps.map((_, i) => (
            <div key={i} className="flex-1 h-1 rounded-full" style={{ backgroundColor: i <= step ? RUST : CARD_LINE }} />
          ))}
        </div>

        <div className="p-5 rounded-[6px] flex flex-col gap-4" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
          <div className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: RUST, fontFamily: MONO }}>{steps[step]}</div>

          {step === 0 && (
            <>
              <div className="flex flex-col gap-2">
                <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Sex</span>
                <div className="flex gap-1.5">
                  <Chip active={sex === "male"} color={RUST} onClick={() => setSex("male")}>Male</Chip>
                  <Chip active={sex === "female"} color={RUST} onClick={() => setSex("female")}>Female</Chip>
                </div>
              </div>
              <Field label="Age"><Input value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, ""))} placeholder="e.g. 27" inputMode="numeric" /></Field>
              <HeightInput valueCm={heightCm} onChangeCm={setHeightCm} unit={heightUnit} onUnitChange={setHeightUnit} />
              <WeightInput label="Current Weight" valueKg={weightKg} onChangeKg={setWeightKg} unit={weightUnit} onUnitChange={setWeightUnit} />
            </>
          )}

          {step === 1 && (
            <>
              <WeightInput label="Goal Weight" hint="leave blank to maintain" valueKg={goalWeightKg} onChangeKg={setGoalWeightKg} unit={weightUnit} onUnitChange={setWeightUnit} />
              <div className="flex flex-col gap-2">
                <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Activity Level</span>
                <div className="flex flex-col gap-1.5">
                  {ACTIVITY_LEVELS.map((a) => (
                    <button key={a.id} onClick={() => setActivityLevel(a.id)} className="p-2.5 rounded-[4px] text-left transition-all" style={{ backgroundColor: activityLevel === a.id ? `${RUST}18` : "transparent", border: `1.5px solid ${activityLevel === a.id ? RUST : CARD_LINE}` }}>
                      <div className="text-sm font-semibold" style={{ color: INK, fontFamily: SERIF }}>{a.label}</div>
                      <div className="text-[11px]" style={{ color: INK_DIM, fontFamily: MONO }}>{a.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-3">
                <Field label="Strength" hint="sessions/wk"><Input value={weeklyStrengthTarget} onChange={(e) => setWeeklyStrengthTarget(e.target.value.replace(/\D/g, ""))} placeholder="e.g. 3" inputMode="numeric" /></Field>
                <Field label="Running" hint="mi/wk"><Input value={weeklyMilesTarget} onChange={(e) => setWeeklyMilesTarget(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="e.g. 10" inputMode="decimal" /></Field>
              </div>
              <p className="text-xs" style={{ color: INK_FAINT, fontFamily: MONO }}>These become your weekly goals on the Progress tab — you can change them anytime.</p>
            </>
          )}

          {step === 2 && (
            <>
              {targets ? (
                <>
                  <p className="text-xs" style={{ color: INK_DIM, fontFamily: MONO }}>Estimated from your profile using the Mifflin-St Jeor formula{goalWeightKg != null && goalWeightKg !== weightKg ? `, adjusted for your goal weight` : ""}. Adjust any of these if you'd rather set your own.</p>
                  <Field label="Daily Calorie Target"><Input value={calorieOverride ?? targets.calorieTarget} onChange={(e) => setCalorieOverride(Number(e.target.value.replace(/\D/g, "")) || 0)} inputMode="numeric" /></Field>
                  <div className="flex gap-3">
                    <Field label="Protein" hint="g"><Input value={proteinOverride ?? targets.proteinTarget} onChange={(e) => setProteinOverride(Number(e.target.value.replace(/\D/g, "")) || 0)} inputMode="numeric" /></Field>
                    <Field label="Fiber" hint="g"><Input value={fiberOverride ?? targets.fiberTarget} onChange={(e) => setFiberOverride(Number(e.target.value.replace(/\D/g, "")) || 0)} inputMode="numeric" /></Field>
                  </div>
                  <div className="text-[11px] pt-1" style={{ color: INK_FAINT, fontFamily: MONO }}>Estimated maintenance (TDEE): {targets.tdee} cal/day</div>
                </>
              ) : (
                <p className="text-sm" style={{ color: INK_DIM, fontFamily: MONO }}>Missing some details from step 1 — using reasonable defaults instead. You can edit targets anytime later.</p>
              )}
            </>
          )}

          <div className="flex gap-2 mt-2">
            {step > 0 && <Btn variant="ghost" onClick={() => setStep((s) => s - 1)}>Back</Btn>}
            {step < 2 ? (
              <Btn onClick={() => setStep((s) => s + 1)} className="flex-1">Continue</Btn>
            ) : (
              <Btn onClick={finish} disabled={saving} className="flex-1"><Check size={15} /> {saving ? "Saving..." : "Start Tracking"}</Btn>
            )}
          </div>
        </div>

        <button onClick={skip} disabled={saving} className="text-xs font-semibold text-center w-full mt-4" style={{ color: INK_FAINT, fontFamily: MONO }}>Skip for now, use defaults</button>
      </div>
    </div>
  );
}

// ================= STRENGTH TAB =================
function ExerciseFormBlock({ ex, exIdx, onUpdate, onAddSet, onUpdateSet, onRemoveSet, onRemove, removable }) {
  return (
    <div className="p-4 flex flex-col gap-4 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_FAINT, fontFamily: MONO }}>Exercise {exIdx + 1}</span>
        {removable && <button onClick={onRemove} className="flex items-center gap-1 text-xs font-semibold" style={{ color: RUST_DIM, fontFamily: MONO }}><Trash2 size={13} /> Remove</button>}
      </div>
      <div className="flex items-center gap-2">
        <button onClick={() => onUpdate("bodyweight", !ex.bodyweight)} className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full transition-all" style={{ backgroundColor: ex.bodyweight ? RUST : "transparent", color: ex.bodyweight ? PAPER_HI : INK_DIM, border: `1.5px solid ${ex.bodyweight ? RUST : CARD_LINE}`, fontFamily: MONO }}>
          Bodyweight Exercise
        </button>
      </div>
      <div className="flex gap-3">
        {!ex.bodyweight && <Field label="Machine / Equipment"><Input value={ex.machine} onChange={(e) => onUpdate("machine", e.target.value)} placeholder="e.g. Cable Row, Barbell" /></Field>}
        <Field label="Exercise"><Input value={ex.exercise} onChange={(e) => onUpdate("exercise", e.target.value)} placeholder="e.g. Seated Row" /></Field>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Muscle Group</span>
        <div className="flex gap-1.5 flex-wrap">
          {MUSCLE_GROUPS.map((mg) => <Chip key={mg.id} active={ex.muscleGroup === mg.id} color={mg.color} onClick={() => onUpdate("muscleGroup", mg.id)}>{mg.label}</Chip>)}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Sets</span>
        {ex.sets.map((row, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="text-xs w-5 font-semibold" style={{ color: INK_FAINT, fontFamily: MONO }}>{i + 1}</span>
            {!ex.bodyweight && <Input placeholder="Weight (lb)" value={row.weight} onChange={(e) => onUpdateSet(i, "weight", e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" />}
            <Input placeholder="Reps" value={row.reps} onChange={(e) => onUpdateSet(i, "reps", e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" />
            {ex.sets.length > 1 && <button onClick={() => onRemoveSet(i)} style={{ color: INK_FAINT }}><X size={16} /></button>}
          </div>
        ))}
        <button onClick={onAddSet} className="text-xs font-semibold self-start mt-1" style={{ color: RUST, fontFamily: MONO }}>+ Add set</button>
      </div>
    </div>
  );
}

function StrengthTab({ user, selectedDay, weekStart, profile }) {
  const [sessions, setSessions] = useState([]);
  const [allSessions, setAllSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const blankExercise = () => ({ key: uid(), machine: "", exercise: "", bodyweight: false, muscleGroup: "chest", sets: [{ weight: "", reps: "" }] });
  const [exercises, setExercises] = useState([blankExercise()]);
  const [justSavedPR, setJustSavedPR] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const keys = await safeList(`strength:${user.name}:`, false);
    const items = await Promise.all(keys.map((k) => safeGet(k, false)));
    const all = items.filter(Boolean);
    setAllSessions(all);
    setSessions(all.sort((a, b) => (a.date < b.date ? 1 : -1)));
    setLoading(false);
  }, [user.name]);
  useEffect(() => { load(); }, [load]);

  const addExerciseBlock = () => setExercises((ex) => [...ex, blankExercise()]);
  const removeExerciseBlock = (key) => setExercises((ex) => ex.filter((e) => e.key !== key));
  const updateExercise = (key, field, val) => setExercises((ex) => ex.map((e) => (e.key === key ? { ...e, [field]: val } : e)));
  const addSetRow = (key) => setExercises((ex) => ex.map((e) => (e.key === key ? { ...e, sets: [...e.sets, { weight: "", reps: "" }] } : e)));
  const updateSet = (key, i, field, val) => setExercises((ex) => ex.map((e) => (e.key === key ? { ...e, sets: e.sets.map((row, idx) => (idx === i ? { ...row, [field]: val } : row)) } : e)));
  const removeSet = (key, i) => setExercises((ex) => ex.map((e) => (e.key === key ? { ...e, sets: e.sets.filter((_, idx) => idx !== i) } : e)));

  const priorBestFor = (exName, excludeId) => {
    const prior = allSessions.filter((s) => s.exercise.toLowerCase() === exName.toLowerCase() && s.id !== excludeId);
    if (!prior.length) return 0;
    return Math.max(...prior.flatMap((s) => s.sets.map((x) => x.weight)));
  };

  const resetForm = () => { setExercises([blankExercise()]); setShowForm(false); setEditingId(null); };

  const startEdit = (session) => {
    setEditingId(session.id);
    setExercises([{
      key: uid(),
      machine: session.machine === "Bodyweight" ? "" : session.machine,
      exercise: session.exercise,
      bodyweight: session.bodyweight,
      muscleGroup: session.muscleGroup || "chest",
      sets: session.sets.map((s) => ({ weight: s.weight ? String(s.weight) : "", reps: String(s.reps) })),
    }]);
    setShowForm(true);
  };

  const save = async () => {
    if (editingId) {
      const ex = exercises[0];
      if (!ex.exercise.trim() || (!ex.machine.trim() && !ex.bodyweight)) return;
      const validSets = ex.sets.filter((s) => s.reps !== "" && (ex.bodyweight || s.weight !== ""));
      if (validSets.length === 0) return;
      const newMax = Math.max(...validSets.map((s) => Number(s.weight || 0)));
      const isPR = !ex.bodyweight && newMax > priorBestFor(ex.exercise.trim(), editingId);
      const record = {
        id: editingId, date: selectedDay,
        machine: ex.bodyweight ? "Bodyweight" : ex.machine.trim(),
        exercise: ex.exercise.trim(), bodyweight: ex.bodyweight, muscleGroup: ex.muscleGroup || "chest",
        sets: validSets.map((s) => ({ weight: Number(s.weight || 0), reps: Number(s.reps) })),
        isPR, loggedAt: Date.now(),
      };
      await safeSet(`strength:${user.name}:${editingId}`, record, false);
      resetForm();
      load();
      return;
    }
    let anySaved = false, anyPR = false;
    for (const ex of exercises) {
      if (!ex.exercise.trim() || (!ex.machine.trim() && !ex.bodyweight)) continue;
      const validSets = ex.sets.filter((s) => s.reps !== "" && (ex.bodyweight || s.weight !== ""));
      if (validSets.length === 0) continue;
      const id = uid();
      const newMax = Math.max(...validSets.map((s) => Number(s.weight || 0)));
      const isPR = !ex.bodyweight && newMax > priorBestFor(ex.exercise.trim());
      const record = {
        id, date: selectedDay,
        machine: ex.bodyweight ? "Bodyweight" : ex.machine.trim(),
        exercise: ex.exercise.trim(), bodyweight: ex.bodyweight, muscleGroup: ex.muscleGroup || "chest",
        sets: validSets.map((s) => ({ weight: Number(s.weight || 0), reps: Number(s.reps) })),
        isPR, loggedAt: Date.now(),
      };
      await safeSet(`strength:${user.name}:${id}`, record, false);
      anySaved = true;
      if (isPR) anyPR = true;
    }
    if (!anySaved) return;
    resetForm();
    if (anyPR) { setJustSavedPR(true); setTimeout(() => setJustSavedPR(false), 3000); }
    load();
  };

  const removeSession = async (id) => { await safeDelete(`strength:${user.name}:${id}`, false); if (editingId === id) resetForm(); load(); };
  const dayeSessions = sessions.filter((s) => s.date === selectedDay);
  const weekDates = weekStart ? DAYS.map((_, i) => addDays(weekStart, i)) : [];
  const weekSessionCount = new Set(sessions.filter((s) => weekDates.includes(s.date)).map((s) => `${s.date}-${s.id}`)).size;
  const strengthTarget = profile?.weeklyStrengthTarget;

  return (
    <div className="flex flex-col gap-4">
      {strengthTarget > 0 && (
        <div className="p-4 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}`, borderTop: `3px solid ${RUST}` }}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] uppercase tracking-[0.12em] font-semibold flex items-center gap-1.5" style={{ color: INK_DIM, fontFamily: MONO }}><Dumbbell size={12} color={RUST} /> This Week</span>
            <span className="text-sm font-semibold" style={{ color: weekSessionCount >= strengthTarget ? MOSS : RUST, fontFamily: MONO }}>{weekSessionCount} / {strengthTarget} sessions</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: CARD_LINE }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (weekSessionCount / strengthTarget) * 100)}%`, backgroundColor: weekSessionCount >= strengthTarget ? MOSS : RUST }} />
          </div>
        </div>
      )}
      {justSavedPR && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-[4px]" style={{ backgroundColor: `${GOLD}18`, border: `1.5px solid ${GOLD}` }}>
          <Award size={17} color={GOLD} />
          <span className="text-sm font-semibold" style={{ color: GOLD, fontFamily: MONO }}>New personal record!</span>
        </div>
      )}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold" style={{ color: INK, fontFamily: SERIF }}>{fmtDate(selectedDay)}</h2>
        <Btn onClick={() => (showForm ? resetForm() : (setShowForm(true), setEditingId(null), setExercises([blankExercise()])))} variant={showForm ? "ghost" : "primary"}>
          {showForm ? <X size={15} /> : <Plus size={15} />} {showForm ? "Cancel" : "Log Set"}
        </Btn>
      </div>

      {showForm && (
        <div className="flex flex-col gap-3">
          {editingId && <div className="text-xs font-semibold px-1" style={{ color: INK_DIM, fontFamily: MONO }}>Editing entry — saving will update it in place.</div>}
          {exercises.map((ex, exIdx) => (
            <ExerciseFormBlock key={ex.key} ex={ex} exIdx={exIdx} removable={exercises.length > 1}
              onUpdate={(field, val) => updateExercise(ex.key, field, val)}
              onAddSet={() => addSetRow(ex.key)}
              onUpdateSet={(i, field, val) => updateSet(ex.key, i, field, val)}
              onRemoveSet={(i) => removeSet(ex.key, i)}
              onRemove={() => removeExerciseBlock(ex.key)} />
          ))}
          {!editingId && <Btn onClick={addExerciseBlock} variant="ghost"><Plus size={15} /> Add Another Exercise</Btn>}
          <Btn onClick={save}><Check size={15} /> {editingId ? "Save Changes" : "Save Session"}</Btn>
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {loading ? <div className="text-sm" style={{ color: INK_DIM, fontFamily: MONO }}>Loading…</div>
          : dayeSessions.length === 0 ? <div className="text-sm py-8 text-center rounded-[4px]" style={{ color: INK_FAINT, backgroundColor: PAPER_HI, border: `1.5px dashed ${CARD_LINE}`, fontFamily: MONO }}>No lifts logged for this day yet.</div>
          : dayeSessions.map((s) => {
            const mg = MUSCLE_GROUPS.find((m) => m.id === s.muscleGroup);
            return (
            <LogCard key={s.id} accent={s.isPR ? GOLD : (mg?.color || CARD_LINE)}>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-semibold text-[15px]" style={{ color: INK, fontFamily: SERIF }}>{s.exercise}</span>
                    {s.isPR && <span className="flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ backgroundColor: `${GOLD}22`, color: GOLD, fontFamily: MONO }}><Award size={10} /> PR</span>}
                    {mg && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide" style={{ backgroundColor: `${mg.color}22`, color: mg.color, fontFamily: MONO }}>{mg.label}</span>}
                  </div>
                  <div className="text-xs mb-2" style={{ color: INK_DIM, fontFamily: MONO }}>{s.machine}</div>
                  <div className="flex gap-1.5 flex-wrap">
                    {s.sets.map((set, i) => (
                      <span key={i} className="text-xs font-semibold px-2 py-1 rounded-[3px]" style={{ backgroundColor: PAPER_DIM, color: INK, border: `1px solid ${CARD_LINE}`, fontFamily: MONO }}>
                        {s.bodyweight ? `${set.reps} reps` : `${set.weight}lb × ${set.reps}`}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex gap-0.5">
                  <IconBtn icon={Pencil} onClick={() => startEdit(s)} title="Edit" />
                  <IconBtn icon={Trash2} onClick={() => removeSession(s.id)} title="Delete" color={RUST_DIM} />
                </div>
              </div>
            </LogCard>
          );})}
      </div>
    </div>
  );
}

// ================= RUNNING TAB =================
function RunningTab({ user, selectedDay, weekStart, profile }) {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [distance, setDistance] = useState("");
  const [hours, setHours] = useState("");
  const [mins, setMins] = useState("");
  const [secs, setSecs] = useState("");
  const [runType, setRunType] = useState("easy");
  const [elevation, setElevation] = useState("");
  const [avgHR, setAvgHR] = useState("");
  const [effort, setEffort] = useState(5);
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const keys = await safeList(`run:${user.name}:`, false);
    const items = await Promise.all(keys.map((k) => safeGet(k, false)));
    setRuns(items.filter(Boolean).sort((a, b) => (a.date < b.date ? 1 : -1)));
    setLoading(false);
  }, [user.name]);
  useEffect(() => { load(); }, [load]);

  const resetForm = () => {
    setDistance(""); setHours(""); setMins(""); setSecs(""); setElevation(""); setAvgHR(""); setNotes(""); setEffort(5); setRunType("easy");
    setShowForm(false); setEditingId(null);
  };

  const startEdit = (r) => {
    setEditingId(r.id);
    setDistance(String(r.distance));
    setHours(String(Math.floor(r.seconds / 3600)) === "0" ? "" : String(Math.floor(r.seconds / 3600)));
    setMins(String(Math.floor((r.seconds % 3600) / 60)));
    setSecs(String(r.seconds % 60));
    setRunType(r.runType || "easy");
    setElevation(r.elevation ? String(r.elevation) : "");
    setAvgHR(r.avgHR ? String(r.avgHR) : "");
    setEffort(r.effort || 5);
    setNotes(r.notes || "");
    setShowForm(true);
  };

  const totalSeconds = (Number(hours || 0) * 3600) + (Number(mins || 0) * 60) + Number(secs || 0);
  const paceStr = (() => {
    const d = Number(distance);
    if (!d || !totalSeconds) return "--:--";
    const paceSec = totalSeconds / d;
    return `${Math.floor(paceSec / 60)}:${String(Math.round(paceSec % 60)).padStart(2, "0")} /mi`;
  })();

  const save = async () => {
    if (!distance || !totalSeconds) return;
    const id = editingId || uid();
    const record = { id, date: selectedDay, distance: Number(distance), seconds: totalSeconds, runType, elevation: Number(elevation || 0), avgHR: Number(avgHR || 0), effort, notes: notes.trim(), loggedAt: Date.now() };
    await safeSet(`run:${user.name}:${id}`, record, false);
    resetForm();
    load();
  };
  const removeRun = async (id) => { await safeDelete(`run:${user.name}:${id}`, false); if (editingId === id) resetForm(); load(); };

  const fmtTime = (secTotal) => {
    const h = Math.floor(secTotal / 3600), m = Math.floor((secTotal % 3600) / 60), s = secTotal % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  };
  const fmtPace = (dist, secTotal) => {
    if (!dist) return "--";
    const paceSec = secTotal / dist;
    return `${Math.floor(paceSec / 60)}:${String(Math.round(paceSec % 60)).padStart(2, "0")}/mi`;
  };
  const typeInfo = (id) => RUN_TYPES.find((t) => t.id === id) || RUN_TYPES[0];
  const dayRuns = runs.filter((r) => r.date === selectedDay);
  const weekDates = weekStart ? DAYS.map((_, i) => addDays(weekStart, i)) : [];
  const weekMiles = runs.filter((r) => weekDates.includes(r.date)).reduce((s, r) => s + r.distance, 0);
  const milesTarget = profile?.weeklyMilesTarget;

  return (
    <div className="flex flex-col gap-4">
      {milesTarget > 0 && (
        <div className="p-4 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}`, borderTop: `3px solid ${SLATE}` }}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] uppercase tracking-[0.12em] font-semibold flex items-center gap-1.5" style={{ color: INK_DIM, fontFamily: MONO }}><Footprints size={12} color={SLATE} /> This Week</span>
            <span className="text-sm font-semibold" style={{ color: weekMiles >= milesTarget ? MOSS : SLATE, fontFamily: MONO }}>{weekMiles.toFixed(1)} / {milesTarget} mi</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: CARD_LINE }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (weekMiles / milesTarget) * 100)}%`, backgroundColor: weekMiles >= milesTarget ? MOSS : SLATE }} />
          </div>
        </div>
      )}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold" style={{ color: INK, fontFamily: SERIF }}>{fmtDate(selectedDay)}</h2>
        <Btn onClick={() => (showForm ? resetForm() : setShowForm(true))} variant={showForm ? "ghost" : "primary"}>{showForm ? <X size={15} /> : <Plus size={15} />} {showForm ? "Cancel" : "Log Run"}</Btn>
      </div>

      {showForm && (
        <div className="p-4 flex flex-col gap-4 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
          {editingId && <div className="text-xs font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Editing entry — saving will update it in place.</div>}
          <div className="flex flex-col gap-2">
            <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Run Type</span>
            <div className="flex gap-1.5 flex-wrap">{RUN_TYPES.map((t) => <Chip key={t.id} active={runType === t.id} color={t.color} onClick={() => setRunType(t.id)}>{t.label}</Chip>)}</div>
          </div>
          <Field label="Distance (miles)"><Input value={distance} onChange={(e) => setDistance(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="e.g. 5.2" inputMode="decimal" /></Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Time</span>
            <div className="flex gap-2 items-center">
              <Input value={hours} onChange={(e) => setHours(e.target.value.replace(/\D/g, ""))} placeholder="hh" inputMode="numeric" className="w-16" />
              <span style={{ color: INK_FAINT }}>:</span>
              <Input value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, ""))} placeholder="mm" inputMode="numeric" className="w-16" />
              <span style={{ color: INK_FAINT }}>:</span>
              <Input value={secs} onChange={(e) => setSecs(e.target.value.replace(/\D/g, ""))} placeholder="ss" inputMode="numeric" className="w-16" />
              <span className="text-sm font-semibold ml-2" style={{ color: RUST, fontFamily: MONO }}>{paceStr}</span>
            </div>
          </div>
          <div className="flex gap-3">
            <Field label="Elevation" hint="ft"><Input value={elevation} onChange={(e) => setElevation(e.target.value.replace(/[^0-9]/g, ""))} placeholder="0" inputMode="numeric" /></Field>
            <Field label="Avg HR" hint="bpm"><Input value={avgHR} onChange={(e) => setAvgHR(e.target.value.replace(/[^0-9]/g, ""))} placeholder="—" inputMode="numeric" /></Field>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Perceived Effort — {effort}/10</span>
            <input type="range" min="1" max="10" value={effort} onChange={(e) => setEffort(Number(e.target.value))} style={{ accentColor: SLATE }} className="w-full" />
          </div>
          <Field label="Notes" hint="optional"><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. humid, felt strong" /></Field>
          <Btn onClick={save}><Check size={15} /> {editingId ? "Save Changes" : "Save Run"}</Btn>
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {loading ? <div className="text-sm" style={{ color: INK_DIM, fontFamily: MONO }}>Loading…</div>
          : dayRuns.length === 0 ? <div className="text-sm py-8 text-center rounded-[4px]" style={{ color: INK_FAINT, backgroundColor: PAPER_HI, border: `1.5px dashed ${CARD_LINE}`, fontFamily: MONO }}>No runs logged for this day yet.</div>
          : dayRuns.map((r) => {
            const ti = typeInfo(r.runType);
            return (
              <LogCard key={r.id} accent={ti.color}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wider" style={{ backgroundColor: `${ti.color}1c`, color: ti.color, fontFamily: MONO }}>{ti.label}</span>
                  <div className="flex gap-0.5">
                    <IconBtn icon={Pencil} onClick={() => startEdit(r)} title="Edit" />
                    <IconBtn icon={Trash2} onClick={() => removeRun(r.id)} title="Delete" color={RUST_DIM} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 mb-2">
                  <div><div className="text-[9px] uppercase tracking-[0.1em] font-semibold" style={{ color: INK_FAINT, fontFamily: MONO }}>Distance</div><div className="font-semibold text-lg" style={{ color: INK, fontFamily: SERIF }}>{r.distance}<span className="text-xs font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}> mi</span></div></div>
                  <div><div className="text-[9px] uppercase tracking-[0.1em] font-semibold" style={{ color: INK_FAINT, fontFamily: MONO }}>Time</div><div className="font-semibold text-lg" style={{ color: INK, fontFamily: SERIF }}>{fmtTime(r.seconds)}</div></div>
                  <div><div className="text-[9px] uppercase tracking-[0.1em] font-semibold" style={{ color: INK_FAINT, fontFamily: MONO }}>Pace</div><div className="font-semibold text-lg" style={{ color: SLATE, fontFamily: SERIF }}>{fmtPace(r.distance, r.seconds)}</div></div>
                </div>
                <div className="flex gap-3 flex-wrap text-xs" style={{ color: INK_DIM, fontFamily: MONO }}>
                  {r.elevation > 0 && <span className="flex items-center gap-1"><Mountain size={12} /> {r.elevation} ft</span>}
                  {r.avgHR > 0 && <span className="flex items-center gap-1"><HeartPulse size={12} /> {r.avgHR} bpm</span>}
                  {r.effort && <span className="flex items-center gap-1"><Timer size={12} /> RPE {r.effort}</span>}
                </div>
                {r.notes && <div className="text-xs mt-2 pt-2" style={{ color: INK_DIM, borderTop: `1px solid ${CARD_LINE}`, fontFamily: MONO }}>{r.notes}</div>}
              </LogCard>
            );
          })}
      </div>
    </div>
  );
}

// ================= CALORIES TAB =================
function MacroRing({ label, value, goal, color }) {
  const pct = goal ? Math.min(100, (value / goal) * 100) : 0;
  const data = [{ value: pct, fill: color }];
  return (
    <div className="flex flex-col items-center">
      <div className="relative w-16 h-16">
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart innerRadius="70%" outerRadius="100%" data={data} startAngle={90} endAngle={-270}>
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
            <RadialBar dataKey="value" cornerRadius={8} background={{ fill: CARD_LINE }} />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex items-center justify-center text-[11px] font-bold" style={{ color: INK, fontFamily: MONO }}>{value}</div>
      </div>
      <div className="text-[9px] uppercase tracking-[0.1em] font-semibold mt-1" style={{ color: INK_DIM, fontFamily: MONO }}>{label}</div>
    </div>
  );
}

const SERVING_UNITS = ["g", "ml", "piece"];

function EditFoodLogRow({ entry, onSave, onCancel, showServing = false }) {
  const [cal, setCal] = useState(String(entry.calories));
  const [protein, setProtein] = useState(String(entry.protein));
  const [fiber, setFiber] = useState(String(entry.fiber || 0));
  const [name, setName] = useState(entry.name);
  const [servingAmount, setServingAmount] = useState(String(entry.servingAmount ?? 100));
  const [servingUnit, setServingUnit] = useState(entry.servingUnit || "g");
  return (
    <div className="p-3 flex flex-col gap-2.5 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${RUST}55` }}>
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" />
      {showServing && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Macros are for this amount</span>
          <div className="flex gap-2">
            <Input value={servingAmount} onChange={(e) => setServingAmount(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="100" inputMode="decimal" className="flex-1" />
            <div className="flex rounded-[3px] overflow-hidden flex-shrink-0" style={{ border: `1.5px solid ${CARD_LINE}` }}>
              {SERVING_UNITS.map((u) => (
                <button key={u} type="button" onClick={() => setServingUnit(u)} className="px-2.5 py-1 text-[11px] font-bold transition-colors" style={{ backgroundColor: servingUnit === u ? RUST : "transparent", color: servingUnit === u ? PAPER_HI : INK_DIM, fontFamily: MONO }}>{u}</button>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="flex gap-2">
        <Input value={cal} onChange={(e) => setCal(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="cal" inputMode="decimal" />
        <Input value={protein} onChange={(e) => setProtein(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="protein" inputMode="decimal" />
        <Input value={fiber} onChange={(e) => setFiber(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="fiber" inputMode="decimal" />
      </div>
      <div className="flex gap-2">
        <Btn onClick={() => onSave({ name: name.trim() || entry.name, calories: Number(cal || 0), protein: Number(protein || 0), fiber: Number(fiber || 0), ...(showServing ? { servingAmount: Number(servingAmount || 100), servingUnit } : {}) })}><Check size={13} /> Save</Btn>

        <Btn onClick={onCancel} variant="ghost">Cancel</Btn>
      </div>
    </div>
  );
}

// Prompts "how much did you actually have?" and scales the food's reference macros live as you type.
function LogAmountSheet({ food, onConfirm, onCancel }) {
  const refAmount = food.servingAmount || 100;
  const unit = food.servingUnit || "g";
  const [amount, setAmount] = useState(String(refAmount));
  const scale = amount ? Number(amount) / refAmount : 0;
  const scaled = {
    calories: Math.round((food.calories || 0) * scale),
    protein: Math.round((food.protein || 0) * scale * 10) / 10,
    fiber: Math.round((food.fiber || 0) * scale * 10) / 10,
  };
  const quickAmounts = [refAmount * 0.5, refAmount, refAmount * 1.5, refAmount * 2].map((n) => Math.round(n));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" style={{ backgroundColor: "rgba(23,21,17,0.55)" }} onClick={onCancel}>
      <div onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-sm rounded-t-[10px] sm:rounded-[10px] p-5 flex flex-col gap-4" style={{ backgroundColor: PAPER, border: `1.5px solid ${CARD_LINE}` }}>
        <div>
          <div className="text-sm font-semibold" style={{ color: INK, fontFamily: SERIF }}>{food.name}</div>
          <div className="text-xs" style={{ color: INK_DIM, fontFamily: MONO }}>Macros listed for {refAmount}{unit}</div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>How much did you have?</span>
          <div className="flex items-center gap-2">
            <Input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" autoFocus />
            <span className="text-sm font-semibold flex-shrink-0" style={{ color: INK_DIM, fontFamily: MONO }}>{unit}</span>
          </div>
          <div className="flex gap-1.5 flex-wrap mt-1">
            {quickAmounts.map((qa) => (
              <button key={qa} onClick={() => setAmount(String(qa))} className="px-2.5 py-1 text-xs font-semibold rounded-full" style={{ backgroundColor: Number(amount) === qa ? RUST : "transparent", color: Number(amount) === qa ? PAPER_HI : INK_DIM, border: `1.5px solid ${Number(amount) === qa ? RUST : CARD_LINE}`, fontFamily: MONO }}>{qa}{unit}</button>
            ))}
          </div>
        </div>

        <div className="p-3 rounded-[4px] flex items-center justify-between" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
          <div>
            <div className="text-lg font-semibold" style={{ color: INK, fontFamily: SERIF }}>{scaled.calories} cal</div>
            <div className="text-xs" style={{ color: INK_DIM, fontFamily: MONO }}>{scaled.protein}p · {scaled.fiber}fib</div>
          </div>
          <Flame size={20} color={RUST} />
        </div>

        <div className="flex gap-2">
          <Btn onClick={() => onConfirm(Number(amount) || 0)} disabled={!amount} className="flex-1"><Check size={15} /> Log It</Btn>
          <Btn onClick={onCancel} variant="ghost">Cancel</Btn>
        </div>
      </div>
    </div>
  );
}

function CaloriesTab({ user, selectedDay, profile }) {
  const [foods, setFoods] = useState([]);
  const [logEntries, setLogEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddFood, setShowAddFood] = useState(false);
  const [search, setSearch] = useState("");
  const [pendingMeal, setPendingMeal] = useState("snack");
  const [foodName, setFoodName] = useState("");
  const [cal, setCal] = useState("");
  const [protein, setProtein] = useState("");
  const [fiber, setFiber] = useState("");
  const [servingAmount, setServingAmount] = useState("100");
  const [servingUnit, setServingUnit] = useState("g");
  const [dietPlan, setDietPlan] = useState(null);
  const [planDayIdx, setPlanDayIdx] = useState(0);
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [editingFoodId, setEditingFoodId] = useState(null);
  const [loggingFood, setLoggingFood] = useState(null); // food object currently being amount-picked

  const load = useCallback(async () => {
    setLoading(true);
    const [foodKeys, logKeys] = await Promise.all([safeList("food:", true), safeList(`foodlog:${user.name}:`, false)]);
    const [foodItems, logItems, plan] = await Promise.all([
      Promise.all(foodKeys.map((k) => safeGet(k, true))),
      Promise.all(logKeys.map((k) => safeGet(k, false))),
      safeGet(`dietplan:${user.name}`, false),
    ]);
    setFoods(foodItems.filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)));
    setLogEntries(logItems.filter(Boolean));
    setDietPlan(plan);
    setPlanDayIdx(0);
    setLoading(false);
  }, [user.name]);
  useEffect(() => { load(); }, [load]);

  const saveFood = async () => {
    if (!foodName.trim() || !cal) return;
    const id = uid();
    const record = { id, name: foodName.trim(), calories: Number(cal), protein: Number(protein || 0), fiber: Number(fiber || 0), servingAmount: Number(servingAmount || 100), servingUnit, addedBy: user.displayName };
    await safeSet(`food:${id}`, record, true);
    setFoodName(""); setCal(""); setProtein(""); setFiber(""); setServingAmount("100"); setServingUnit("g");
    setShowAddFood(false);
    load();
  };

  const openLogAmount = (food) => setLoggingFood(food);

  const confirmLogAmount = async (food, actualAmount) => {
    const ref = food.servingAmount || 100;
    const scale = ref > 0 ? actualAmount / ref : 1;
    const id = uid();
    const entry = {
      id, date: selectedDay, foodId: food.id, name: food.name,
      calories: Math.round(food.calories * scale), protein: Math.round(food.protein * scale * 10) / 10,
      fiber: Math.round((food.fiber || 0) * scale * 10) / 10,
      loggedAmount: actualAmount, loggedUnit: food.servingUnit || "g",
      meal: pendingMeal, loggedAt: Date.now(),
    };
    await safeSet(`foodlog:${user.name}:${id}`, entry, false);
    setLoggingFood(null);
    load();
  };

  const removeEntry = async (id) => { await safeDelete(`foodlog:${user.name}:${id}`, false); load(); };
  const saveEditedEntry = async (entry, updates) => {
    const updated = { ...entry, ...updates };
    await safeSet(`foodlog:${user.name}:${entry.id}`, updated, false);
    setEditingEntryId(null);
    load();
  };
  const logPlanItem = async (item, meal) => {
    const id = uid();
    const entry = { id, date: selectedDay, foodId: null, name: item.name, calories: item.calories, protein: item.protein, fiber: item.fiber || 0, meal, loggedAt: Date.now() };
    await safeSet(`foodlog:${user.name}:${id}`, entry, false);
    load();
  };
  const clearPlan = async () => { await safeDelete(`dietplan:${user.name}`, false); load(); };
  const saveEditedFood = async (food, updates) => {
    const updated = { ...food, ...updates };
    await safeSet(`food:${food.id}`, updated, true);
    setEditingFoodId(null);
    load();
  };
  const removeFood = async (id) => { await safeDelete(`food:${id}`, true); load(); };

  const dayEntries = logEntries.filter((e) => e.date === selectedDay);
  const totals = dayEntries.reduce((acc, e) => ({ calories: acc.calories + e.calories, protein: acc.protein + e.protein, fiber: acc.fiber + (e.fiber || 0) }), { calories: 0, protein: 0, fiber: 0 });
  const filteredFoods = foods.filter((f) => f.name.toLowerCase().includes(search.toLowerCase()));
  const GOALS = { calories: profile?.calorieTarget || 2200, protein: profile?.proteinTarget || 150, fiber: profile?.fiberTarget || 30 };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold" style={{ color: INK, fontFamily: SERIF }}>{fmtDate(selectedDay)}</h2>
        <Btn onClick={() => setShowAddFood((v) => !v)} variant={showAddFood ? "ghost" : "primary"}>{showAddFood ? <X size={15} /> : <Plus size={15} />} {showAddFood ? "Cancel" : "Add Food"}</Btn>
      </div>

      <div className="p-5 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}`, borderTop: `3px solid ${RUST}` }}>
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 mb-1"><Flame size={12} color={RUST} /><span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Calories Today</span></div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[34px] font-semibold leading-none" style={{ color: INK, fontFamily: SERIF }}>{totals.calories}</span>
              <span className="text-sm font-semibold" style={{ color: INK_FAINT, fontFamily: MONO }}>/ {GOALS.calories}</span>
            </div>
            <div className="text-[11px] mt-1" style={{ color: totals.calories > GOALS.calories ? RUST : INK_DIM, fontFamily: MONO }}>
              {totals.calories > GOALS.calories ? `${totals.calories - GOALS.calories} over` : `${GOALS.calories - totals.calories} remaining`}
            </div>
          </div>
          <div className="flex gap-3">
            <MacroRing label="Protein" value={totals.protein} goal={GOALS.protein} color={RUST} />
            <MacroRing label="Fiber" value={totals.fiber} goal={GOALS.fiber} color={MOSS} />
          </div>
        </div>
      </div>

      {dietPlan && dietPlan.days?.length > 0 && (
        <div className="rounded-[4px] overflow-hidden" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${MOSS}55` }}>
          <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: `1.5px solid ${CARD_LINE}`, backgroundColor: `${MOSS}0c` }}>
            <div className="flex items-center gap-2">
              <ClipboardList size={14} color={MOSS} />
              <span className="text-sm font-semibold" style={{ color: INK, fontFamily: MONO }}>Your Diet Plan</span>
            </div>
            <button onClick={clearPlan} className="text-[11px] font-semibold" style={{ color: INK_FAINT, fontFamily: MONO }}>Clear</button>
          </div>
          {dietPlan.days.length > 1 && (
            <div className="flex gap-1.5 px-4 pt-3">
              {dietPlan.days.map((d, i) => (
                <button key={i} onClick={() => setPlanDayIdx(i)} className="px-3 py-1 text-xs font-semibold rounded-full" style={{ backgroundColor: planDayIdx === i ? MOSS : "transparent", color: planDayIdx === i ? PAPER_HI : INK_DIM, border: `1.5px solid ${planDayIdx === i ? MOSS : CARD_LINE}`, fontFamily: MONO }}>{d.label}</button>
              ))}
            </div>
          )}
          <div className="p-4 flex flex-col gap-3">
            {(dietPlan.days[planDayIdx]?.meals || []).map((mealBlock, mi) => (
              <div key={mi}>
                <div className="text-[10px] uppercase tracking-[0.1em] font-semibold mb-1.5" style={{ color: INK_FAINT, fontFamily: MONO }}>{MEALS.find((m) => m.id === mealBlock.meal)?.label || mealBlock.meal}</div>
                <div className="flex flex-col gap-1.5">
                  {mealBlock.items.map((item, ii) => (
                    <button key={ii} onClick={() => logPlanItem(item, mealBlock.meal)} className="p-3 flex items-center justify-between text-left rounded-[3px] transition-colors" style={{ backgroundColor: PAPER_DIM, border: `1px solid ${CARD_LINE}` }}>
                      <div>
                        <div className="font-semibold text-sm" style={{ color: INK, fontFamily: SERIF }}>{item.name}</div>
                        <div className="text-xs" style={{ color: INK_DIM, fontFamily: MONO }}>{item.calories} cal · {item.protein}p · {item.fiber || 0}fib</div>
                      </div>
                      <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full" style={{ backgroundColor: `${MOSS}20`, color: MOSS, fontFamily: MONO }}><Plus size={11} /> Log</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showAddFood && (
        <div className="p-4 flex flex-col gap-4 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
          <p className="text-xs" style={{ color: INK_DIM, fontFamily: MONO }}>Adding to the shared family food list — everyone can log it, at any amount.</p>
          <Field label="Food name"><Input value={foodName} onChange={(e) => setFoodName(e.target.value)} placeholder="e.g. Avocado, White Bread, Milk" /></Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Macros are for this amount</span>
            <div className="flex gap-2">
              <Input value={servingAmount} onChange={(e) => setServingAmount(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="100" inputMode="decimal" className="flex-1" />
              <div className="flex rounded-[3px] overflow-hidden flex-shrink-0" style={{ border: `1.5px solid ${CARD_LINE}` }}>
                {SERVING_UNITS.map((u) => (
                  <button key={u} type="button" onClick={() => setServingUnit(u)} className="px-2.5 py-2 text-[11px] font-bold transition-colors" style={{ backgroundColor: servingUnit === u ? RUST : "transparent", color: servingUnit === u ? PAPER_HI : INK_DIM, fontFamily: MONO }}>{u}</button>
                ))}
              </div>
            </div>
            <p className="text-[11px]" style={{ color: INK_FAINT, fontFamily: MONO }}>Use "g" for solids like bread or avocado, "ml" for liquids, or "piece" for whole items like an egg or banana. You'll enter the actual amount you had each time you log it.</p>
          </div>
          <div className="flex gap-3">
            <Field label="Calories"><Input value={cal} onChange={(e) => setCal(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" /></Field>
            <Field label="Protein" hint="g"><Input value={protein} onChange={(e) => setProtein(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" /></Field>
            <Field label="Fiber" hint="g"><Input value={fiber} onChange={(e) => setFiber(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" /></Field>
          </div>
          <Btn onClick={saveFood}><Check size={15} /> Save to Food List</Btn>
        </div>
      )}

      <div className="flex gap-1.5">{MEALS.map((m) => <Chip key={m.id} active={pendingMeal === m.id} color={RUST} onClick={() => setPendingMeal(m.id)}>{m.label}</Chip>)}</div>

      <div className="flex flex-col gap-3">
        {dayEntries.length === 0 ? <div className="text-sm py-4 text-center rounded-[4px]" style={{ color: INK_FAINT, backgroundColor: PAPER_HI, border: `1.5px dashed ${CARD_LINE}`, fontFamily: MONO }}>Nothing logged yet today.</div>
          : MEALS.map((m) => {
            const items = dayEntries.filter((e) => (e.meal || "snack") === m.id);
            if (!items.length) return null;
            return (
              <div key={m.id}>
                <div className="text-[10px] uppercase tracking-[0.1em] font-semibold mb-1.5" style={{ color: INK_FAINT, fontFamily: MONO }}>{m.label}</div>
                <div className="flex flex-col gap-1.5">
                  {items.map((e) => editingEntryId === e.id ? (
                    <EditFoodLogRow key={e.id} entry={e} onCancel={() => setEditingEntryId(null)} onSave={(updates) => saveEditedEntry(e, updates)} />
                  ) : (
                    <div key={e.id} className="p-3 flex items-center justify-between rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
                      <div><div className="font-semibold text-sm" style={{ color: INK, fontFamily: SERIF }}>{e.name} {e.loggedAmount != null && <span className="font-normal" style={{ color: INK_DIM, fontFamily: MONO }}>· {e.loggedAmount}{e.loggedUnit || "g"}</span>}</div><div className="text-xs" style={{ color: INK_DIM, fontFamily: MONO }}>{e.calories} cal · {e.protein}p · {e.fiber || 0}fib</div></div>
                      <div className="flex gap-0.5">
                        <IconBtn icon={Pencil} onClick={() => setEditingEntryId(e.id)} title="Edit" />
                        <IconBtn icon={Trash2} onClick={() => removeEntry(e.id)} title="Delete" color={RUST_DIM} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
      </div>

      <div className="pt-2">
        <div className="text-[10px] uppercase tracking-[0.12em] font-semibold mb-2" style={{ color: INK_DIM, fontFamily: MONO }}>Shared Food List</div>
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search foods…" className="mb-2" />
        {loading ? <div className="text-sm" style={{ color: INK_DIM, fontFamily: MONO }}>Loading…</div>
          : filteredFoods.length === 0 ? <div className="text-sm py-4 text-center rounded-[4px]" style={{ color: INK_FAINT, backgroundColor: PAPER_HI, border: `1.5px dashed ${CARD_LINE}`, fontFamily: MONO }}>No foods yet — add one above to start the shared list.</div>
          : <div className="flex flex-col gap-1.5 max-h-80 overflow-y-auto">
            {filteredFoods.map((f) => editingFoodId === f.id ? (
              <EditFoodLogRow key={f.id} entry={f} showServing onCancel={() => setEditingFoodId(null)} onSave={(updates) => saveEditedFood(f, updates)} />
            ) : (
              <div key={f.id} className="p-3 flex items-center justify-between rounded-[4px]" style={{ backgroundColor: PAPER_DIM, border: `1px solid ${CARD_LINE}` }}>
                <button onClick={() => openLogAmount(f)} className="flex-1 text-left flex items-center gap-2 min-w-0">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate" style={{ color: INK, fontFamily: SERIF }}>{f.name} <span className="font-normal" style={{ color: INK_DIM, fontFamily: MONO }}>· per {f.servingAmount || 100}{f.servingUnit || "g"}</span></div>
                    <div className="text-xs" style={{ color: INK_DIM, fontFamily: MONO }}>{f.calories} cal · {f.protein}p · {f.fiber || 0}fib {f.addedBy && `· added by ${f.addedBy}`}</div>
                  </div>
                </button>
                <div className="flex items-center gap-0.5 flex-shrink-0">
                  <button onClick={() => openLogAmount(f)} title="Log this" className="p-1.5" style={{ color: RUST }}><Plus size={16} /></button>
                  <IconBtn icon={Pencil} onClick={() => setEditingFoodId(f.id)} title="Edit" />
                  <IconBtn icon={Trash2} onClick={() => removeFood(f.id)} title="Delete" color={RUST_DIM} />
                </div>
              </div>
            ))}
          </div>}
      </div>

      {loggingFood && (
        <LogAmountSheet food={loggingFood} onCancel={() => setLoggingFood(null)} onConfirm={(amt) => confirmLogAmount(loggingFood, amt)} />
      )}
    </div>
  );
}

// ================= WEIGHT CHECK-IN =================
// ================= GOALS PANEL =================
function GoalsPanel({ user, profile, onProfileUpdate }) {
  const [editing, setEditing] = useState(false);
  const [sex, setSex] = useState(profile?.sex || "male");
  const [age, setAge] = useState(String(profile?.age || ""));
  const [heightFt, setHeightFt] = useState(profile ? String(Math.floor(cmToIn(profile.heightCm) / 12)) : "");
  const [heightIn, setHeightIn] = useState(profile ? String(Math.round(cmToIn(profile.heightCm) % 12)) : "");
  const [weight, setWeight] = useState(String(profile?.weightLb || ""));
  const [goalWeight, setGoalWeight] = useState(String(profile?.goalWeightLb || ""));
  const [activityLevel, setActivityLevel] = useState(profile?.activityLevel || "moderate");
  const [weeklyStrengthTarget, setWeeklyStrengthTarget] = useState(String(profile?.weeklyStrengthTarget ?? 3));
  const [weeklyMilesTarget, setWeeklyMilesTarget] = useState(String(profile?.weeklyMilesTarget ?? 10));
  const [calorieTarget, setCalorieTarget] = useState(String(profile?.calorieTarget || 2200));
  const [proteinTarget, setProteinTarget] = useState(String(profile?.proteinTarget || 150));
  const [fiberTarget, setFiberTarget] = useState(String(profile?.fiberTarget || 30));
  const [saving, setSaving] = useState(false);

  const recalculate = () => {
    const heightCm = inToCm(Number(heightFt || 0) * 12 + Number(heightIn || 0));
    const weightKg = lbToKg(Number(weight || 0));
    const goalWeightKg = lbToKg(Number(goalWeight || weight || 0));
    if (!age || !heightCm || !weight) return;
    const t = calculateTargets({ sex, age: Number(age), heightCm, weightKg, goalWeightKg, activityLevel });
    setCalorieTarget(String(t.calorieTarget));
    setProteinTarget(String(t.proteinTarget));
    setFiberTarget(String(t.fiberTarget));
  };

  const save = async () => {
    setSaving(true);
    const heightCm = inToCm(Number(heightFt || 0) * 12 + Number(heightIn || 0));
    const updated = {
      ...profile,
      sex, age: Number(age || 0), heightCm, weightLb: Number(weight || 0), goalWeightLb: Number(goalWeight || weight || 0),
      activityLevel,
      weeklyStrengthTarget: Number(weeklyStrengthTarget || 0),
      weeklyMilesTarget: Number(weeklyMilesTarget || 0),
      calorieTarget: Number(calorieTarget || 0),
      proteinTarget: Number(proteinTarget || 0),
      fiberTarget: Number(fiberTarget || 0),
      updatedAt: Date.now(),
    };
    await safeSet(`profile:${user.name}`, updated, false);
    setSaving(false);
    setEditing(false);
    onProfileUpdate?.(updated);
  };

  if (!editing) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold flex items-center gap-2" style={{ color: INK, fontFamily: SERIF }}><Target size={16} color={RUST} /> Your Goals</h3>
          <Btn onClick={() => setEditing(true)}><Pencil size={14} /> Edit</Btn>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <StatCard icon={Flame} label="Daily Calories" value={profile?.calorieTarget || "—"} accent={RUST} />
          <StatCard icon={Scale} label="Goal Weight" value={profile?.goalWeightLb || "—"} unit="lb" accent={SLATE} />
          <StatCard icon={Dumbbell} label="Strength Target" value={profile?.weeklyStrengthTarget ?? "—"} unit="/wk" accent={GOLD} />
          <StatCard icon={Footprints} label="Running Target" value={profile?.weeklyMilesTarget ?? "—"} unit="mi/wk" accent={RUST_DIM} />
        </div>
        <div className="p-4 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
          <div className="text-[10px] uppercase tracking-[0.12em] font-semibold mb-2" style={{ color: INK_DIM, fontFamily: MONO }}>Daily Macros</div>
          <div className="flex gap-4">
            <div><div className="text-lg font-semibold" style={{ color: RUST, fontFamily: SERIF }}>{profile?.proteinTarget || "—"}g</div><div className="text-[10px]" style={{ color: INK_FAINT, fontFamily: MONO }}>Protein</div></div>
            <div><div className="text-lg font-semibold" style={{ color: MOSS, fontFamily: SERIF }}>{profile?.fiberTarget || "—"}g</div><div className="text-[10px]" style={{ color: INK_FAINT, fontFamily: MONO }}>Fiber</div></div>
          </div>
        </div>
        {profile?.skipped && <p className="text-xs" style={{ color: INK_FAINT, fontFamily: MONO }}>These are default placeholder targets — hit Edit to personalize them.</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: INK, fontFamily: SERIF }}>Edit Goals</h3>
        <Btn onClick={() => setEditing(false)} variant="ghost"><X size={14} /> Cancel</Btn>
      </div>

      <div className="p-4 flex flex-col gap-4 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
        <div className="flex flex-col gap-2">
          <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Sex</span>
          <div className="flex gap-1.5">
            <Chip active={sex === "male"} color={RUST} onClick={() => setSex("male")}>Male</Chip>
            <Chip active={sex === "female"} color={RUST} onClick={() => setSex("female")}>Female</Chip>
          </div>
        </div>
        <div className="flex gap-3">
          <Field label="Age"><Input value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, ""))} inputMode="numeric" /></Field>
          <Field label="Weight" hint="lb"><Input value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" /></Field>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Height</span>
          <div className="flex gap-2">
            <Input value={heightFt} onChange={(e) => setHeightFt(e.target.value.replace(/\D/g, ""))} placeholder="ft" inputMode="numeric" />
            <Input value={heightIn} onChange={(e) => setHeightIn(e.target.value.replace(/\D/g, ""))} placeholder="in" inputMode="numeric" />
          </div>
        </div>
        <Field label="Goal Weight" hint="lb"><Input value={goalWeight} onChange={(e) => setGoalWeight(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" /></Field>
        <div className="flex flex-col gap-2">
          <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Activity Level</span>
          <div className="flex flex-col gap-1.5">
            {ACTIVITY_LEVELS.map((a) => (
              <button key={a.id} onClick={() => setActivityLevel(a.id)} className="p-2 rounded-[4px] text-left transition-all" style={{ backgroundColor: activityLevel === a.id ? `${RUST}18` : "transparent", border: `1.5px solid ${activityLevel === a.id ? RUST : CARD_LINE}` }}>
                <div className="text-sm font-semibold" style={{ color: INK, fontFamily: SERIF }}>{a.label}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-3">
          <Field label="Strength" hint="sessions/wk"><Input value={weeklyStrengthTarget} onChange={(e) => setWeeklyStrengthTarget(e.target.value.replace(/\D/g, ""))} inputMode="numeric" /></Field>
          <Field label="Running" hint="mi/wk"><Input value={weeklyMilesTarget} onChange={(e) => setWeeklyMilesTarget(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" /></Field>
        </div>

        <div style={{ borderTop: `1.5px solid ${CARD_LINE}` }} className="pt-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-[0.12em] font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}>Nutrition Targets</span>
            <button onClick={recalculate} className="text-xs font-semibold" style={{ color: RUST, fontFamily: MONO }}>Recalculate</button>
          </div>
          <Field label="Daily Calories"><Input value={calorieTarget} onChange={(e) => setCalorieTarget(e.target.value.replace(/\D/g, ""))} inputMode="numeric" /></Field>
          <div className="flex gap-3">
            <Field label="Protein" hint="g"><Input value={proteinTarget} onChange={(e) => setProteinTarget(e.target.value.replace(/\D/g, ""))} inputMode="numeric" /></Field>
            <Field label="Fiber" hint="g"><Input value={fiberTarget} onChange={(e) => setFiberTarget(e.target.value.replace(/\D/g, ""))} inputMode="numeric" /></Field>
          </div>
        </div>

        <Btn onClick={save} disabled={saving}><Check size={15} /> {saving ? "Saving..." : "Save Goals"}</Btn>
      </div>
    </div>
  );
}

function WeightCheckIn({ user }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [weight, setWeight] = useState("");
  const [note, setNote] = useState("");
  const [checkInDate, setCheckInDate] = useState(todayISO());

  const load = useCallback(async () => {
    setLoading(true);
    const keys = await safeList(`weight:${user.name}:`, false);
    const items = await Promise.all(keys.map((k) => safeGet(k, false)));
    setEntries(items.filter(Boolean).sort((a, b) => (a.date < b.date ? 1 : -1)));
    setLoading(false);
  }, [user.name]);
  useEffect(() => { load(); }, [load]);

  const resetForm = () => { setWeight(""); setNote(""); setCheckInDate(todayISO()); setShowForm(false); setEditingId(null); };
  const startEdit = (e) => { setEditingId(e.id); setWeight(String(e.weight)); setNote(e.note || ""); setCheckInDate(e.date); setShowForm(true); };

  const save = async () => {
    if (!weight) return;
    const id = editingId || uid();
    const record = { id, date: checkInDate, weight: Number(weight), note: note.trim(), loggedAt: Date.now() };
    await safeSet(`weight:${user.name}:${id}`, record, false);
    resetForm();
    load();
  };
  const remove = async (id) => { await safeDelete(`weight:${user.name}:${id}`, false); if (editingId === id) resetForm(); load(); };

  const chartData = useMemo(() => [...entries].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-12).map((e) => ({ date: fmtDate(e.date).split(",")[1], weight: e.weight })), [entries]);
  const latest = entries[0];
  const previous = entries[1];
  const delta = latest && previous ? +(latest.weight - previous.weight).toFixed(1) : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Scale size={16} color={SLATE} />
          <h3 className="text-lg font-semibold" style={{ color: INK, fontFamily: SERIF }}>Weekly Weigh-In</h3>
        </div>
        <Btn onClick={() => (showForm ? resetForm() : (setShowForm(true), setEditingId(null), setCheckInDate(todayISO())))} variant={showForm ? "ghost" : "primary"}>
          {showForm ? <X size={15} /> : <Plus size={15} />} {showForm ? "Cancel" : "Check In"}
        </Btn>
      </div>

      {showForm && (
        <div className="p-4 flex flex-col gap-4 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
          <div className="flex gap-3">
            <Field label="Date"><Input type="date" value={checkInDate} onChange={(e) => setCheckInDate(e.target.value)} /></Field>
            <Field label="Weight" hint="lb"><Input value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="e.g. 172.4" inputMode="decimal" /></Field>
          </div>
          <Field label="Note" hint="optional"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. after long run, low sleep week" /></Field>
          <Btn onClick={save}><Check size={15} /> {editingId ? "Save Changes" : "Save Check-In"}</Btn>
        </div>
      )}

      {latest && (
        <div className="grid grid-cols-2 gap-3">
          <StatCard icon={Scale} label="Latest Weight" value={latest.weight} unit="lb" accent={SLATE} sub={fmtDate(latest.date)} />
          <StatCard icon={TrendingUp} label="Change" value={delta !== null ? `${delta > 0 ? "+" : ""}${delta}` : "—"} unit={delta !== null ? "lb" : ""} accent={delta > 0 ? RUST : delta < 0 ? MOSS : INK_FAINT} sub={previous ? `vs ${fmtDate(previous.date)}` : "Need 2+ entries"} />
        </div>
      )}

      {chartData.length > 1 && (
        <div style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }} className="p-3 rounded-[4px]">
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={CARD_LINE} vertical={false} />
              <XAxis dataKey="date" stroke={INK_FAINT} fontSize={10} tickLine={false} axisLine={{ stroke: CARD_LINE }} />
              <YAxis stroke={INK_FAINT} fontSize={10} tickLine={false} axisLine={false} width={36} domain={["dataMin - 2", "dataMax + 2"]} />
              <Tooltip contentStyle={{ backgroundColor: PAPER_HI, border: `1px solid ${CARD_LINE}`, fontSize: 12, borderRadius: 4, fontFamily: MONO }} labelStyle={{ color: INK }} />
              <Line type="monotone" dataKey="weight" stroke={SLATE} strokeWidth={2} dot={{ fill: SLATE, r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {loading ? <div className="text-sm" style={{ color: INK_DIM, fontFamily: MONO }}>Loading…</div>
          : entries.length === 0 ? <div className="text-sm py-8 text-center rounded-[4px]" style={{ color: INK_FAINT, backgroundColor: PAPER_HI, border: `1.5px dashed ${CARD_LINE}`, fontFamily: MONO }}>No check-ins yet. Log your weight weekly to track trends.</div>
          : entries.map((e) => (
            <LogCard key={e.id} accent={SLATE}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-semibold" style={{ color: INK, fontFamily: SERIF }}>{e.weight} lb</span>
                    <span className="text-xs" style={{ color: INK_FAINT, fontFamily: MONO }}>{fmtDate(e.date)}</span>
                  </div>
                  {e.note && <div className="text-xs mt-1" style={{ color: INK_DIM, fontFamily: MONO }}>{e.note}</div>}
                </div>
                <div className="flex gap-0.5">
                  <IconBtn icon={Pencil} onClick={() => startEdit(e)} title="Edit" />
                  <IconBtn icon={Trash2} onClick={() => remove(e.id)} title="Delete" color={RUST_DIM} />
                </div>
              </div>
            </LogCard>
          ))}
      </div>
    </div>
  );
}

// ================= PROGRESS TAB =================
function ProgressTab({ user, weekStart, profile, onProfileUpdate }) {
  const [strengthAll, setStrengthAll] = useState([]);
  const [runsAll, setRunsAll] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState("training");

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [sKeys, rKeys] = await Promise.all([safeList(`strength:${user.name}:`, false), safeList(`run:${user.name}:`, false)]);
      const [sItems, rItems] = await Promise.all([
        Promise.all(sKeys.map((k) => safeGet(k, false))),
        Promise.all(rKeys.map((k) => safeGet(k, false))),
      ]);
      setStrengthAll(sItems.filter(Boolean));
      setRunsAll(rItems.filter(Boolean));
      setLoading(false);
    })();
  }, [user.name]);

  const weekDates = DAYS.map((_, i) => addDays(weekStart, i));
  const prevWeekStart = addDays(weekStart, -7);
  const prevWeekDates = DAYS.map((_, i) => addDays(prevWeekStart, i));

  const runByDay = useMemo(() => weekDates.map((iso) => {
    const dayRuns = runsAll.filter((r) => r.date === iso);
    return { day: iso.slice(8, 10), distance: Number(dayRuns.reduce((s, r) => s + r.distance, 0).toFixed(2)) };
  }), [runsAll, weekStart]);

  const weekVol = (dates) => strengthAll.filter((s) => dates.includes(s.date)).reduce((sum, s) => sum + s.sets.reduce((ss, set) => ss + set.weight * set.reps, 0), 0);
  const weekMiles = (dates) => runsAll.filter((r) => dates.includes(r.date)).reduce((s, r) => s + r.distance, 0);

  const dayBreakdown = useMemo(() => weekDates.map((iso) => {
    const daySessions = strengthAll.filter((s) => s.date === iso);
    const byMuscle = {};
    daySessions.forEach((s) => {
      const mg = s.muscleGroup || "chest";
      byMuscle[mg] = byMuscle[mg] || [];
      byMuscle[mg].push(s.exercise);
    });
    return { iso, dayLabel: DAYS[(new Date(iso + "T00:00:00").getDay() + 6) % 7], exerciseCount: daySessions.length, byMuscle };
  }), [strengthAll, weekStart]);

  const thisVol = weekVol(weekDates), lastVol = weekVol(prevWeekDates);
  const thisMiles = weekMiles(weekDates), lastMiles = weekMiles(prevWeekDates);
  const volDelta = lastVol > 0 ? Math.round(((thisVol - lastVol) / lastVol) * 100) : null;
  const milesDelta = lastMiles > 0 ? Math.round(((thisMiles - lastMiles) / lastMiles) * 100) : null;
  const prCount = strengthAll.filter((s) => s.isPR && weekDates.includes(s.date)).length;

  const streak = useMemo(() => {
    let count = 0, cursor = todayISO();
    const activeDates = new Set([...strengthAll.map((s) => s.date), ...runsAll.map((r) => r.date)]);
    while (activeDates.has(cursor)) { count++; cursor = addDays(cursor, -1); }
    return count;
  }, [strengthAll, runsAll]);

  const exerciseNames = useMemo(() => [...new Set(strengthAll.map((s) => s.exercise))].sort(), [strengthAll]);
  const [selectedExercise, setSelectedExercise] = useState("");
  useEffect(() => { if (exerciseNames.length && !selectedExercise) setSelectedExercise(exerciseNames[0]); }, [exerciseNames]);

  const exerciseTrend = useMemo(() => strengthAll.filter((s) => s.exercise === selectedExercise).sort((a, b) => (a.date > b.date ? 1 : -1)).slice(-12)
    .map((s) => ({ date: fmtDate(s.date).split(",")[1], maxWeight: Math.max(...s.sets.map((x) => x.weight)) })), [strengthAll, selectedExercise]);

  const recentPRs = useMemo(() => strengthAll.filter((s) => s.isPR).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5), [strengthAll]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-1 p-1 rounded-[4px] w-full" style={{ backgroundColor: PAPER_DIM }}>
        {[{ id: "training", label: "Training" }, { id: "goals", label: "Goals" }, { id: "weight", label: "Weigh-In" }].map((t) => (
          <button key={t.id} onClick={() => setSubTab(t.id)} className="flex-1 py-2 text-xs font-semibold uppercase tracking-wider rounded-[3px] transition-all"
            style={{ color: subTab === t.id ? PAPER_HI : INK_DIM, backgroundColor: subTab === t.id ? INK : "transparent", fontFamily: MONO }}>{t.label}</button>
        ))}
      </div>

      {subTab === "weight" ? <WeightCheckIn user={user} /> : subTab === "goals" ? <GoalsPanel user={user} profile={profile} onProfileUpdate={onProfileUpdate} /> : loading ? <div className="text-sm" style={{ color: INK_DIM, fontFamily: MONO }}>Loading…</div> : (
        <div className="flex flex-col gap-6">
          {profile && (profile.weeklyStrengthTarget > 0 || profile.weeklyMilesTarget > 0) && (
            <div className="flex flex-col gap-2.5">
              {profile.weeklyStrengthTarget > 0 && (
                <div className="p-3 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: INK, fontFamily: MONO }}><Dumbbell size={12} color={RUST} /> Strength Sessions</span>
                    <span className="text-xs font-bold" style={{ color: RUST, fontFamily: MONO }}>{strengthAll.filter((s) => weekDates.includes(s.date)).length} / {profile.weeklyStrengthTarget}</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: CARD_LINE }}>
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (strengthAll.filter((s) => weekDates.includes(s.date)).length / profile.weeklyStrengthTarget) * 100)}%`, backgroundColor: RUST }} />
                  </div>
                </div>
              )}
              {profile.weeklyMilesTarget > 0 && (
                <div className="p-3 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: INK, fontFamily: MONO }}><Footprints size={12} color={SLATE} /> Running Distance</span>
                    <span className="text-xs font-bold" style={{ color: SLATE, fontFamily: MONO }}>{thisMiles.toFixed(1)} / {profile.weeklyMilesTarget} mi</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: CARD_LINE }}>
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (thisMiles / profile.weeklyMilesTarget) * 100)}%`, backgroundColor: SLATE }} />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <StatCard icon={Dumbbell} label="Exercises Logged" value={strengthAll.filter((s) => weekDates.includes(s.date)).length} accent={RUST} sub="this week" />
            <StatCard icon={Footprints} label="Week Miles" value={thisMiles.toFixed(1)} accent={SLATE} sub={milesDelta !== null ? `${milesDelta >= 0 ? "+" : ""}${milesDelta}% vs last week` : "First week logged"} />
            <StatCard icon={Flame} label="Day Streak" value={streak} unit="days" accent={GOLD} sub={streak > 0 ? "Keep it going" : "Log today to start"} />
            <StatCard icon={Award} label="PRs This Week" value={prCount} accent={RUST_DIM} sub={prCount > 0 ? "Nice work" : "None yet"} />
          </div>

          {recentPRs.length > 0 && (
            <div>
              <div className="text-[11px] uppercase tracking-[0.12em] mb-2 flex items-center gap-2 font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}><Award size={13} color={GOLD} /> Recent PRs</div>
              <div className="flex flex-col gap-1.5">
                {recentPRs.map((s) => (
                  <div key={s.id} className="flex items-center justify-between px-3 py-2 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${GOLD}44` }}>
                    <span className="text-sm font-semibold" style={{ color: INK, fontFamily: SERIF }}>{s.exercise}</span>
                    <span className="text-sm font-bold" style={{ color: GOLD, fontFamily: MONO }}>{Math.max(...s.sets.map((x) => x.weight))} lb</span>
                    <span className="text-xs" style={{ color: INK_FAINT, fontFamily: MONO }}>{fmtDate(s.date).split(",")[1]}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="text-[11px] uppercase tracking-[0.12em] mb-2 flex items-center gap-2 font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}><Dumbbell size={13} /> This Week, Day by Day</div>
            <div className="flex flex-col gap-2">
              {dayBreakdown.map((d) => (
                <div key={d.iso} className="p-3 rounded-[4px]" style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-semibold" style={{ color: INK, fontFamily: SERIF }}>{d.dayLabel} · {fmtDate(d.iso).split(",")[1]}</span>
                    <span className="text-[11px] font-semibold" style={{ color: INK_FAINT, fontFamily: MONO }}>{d.exerciseCount} {d.exerciseCount === 1 ? "exercise" : "exercises"}</span>
                  </div>
                  {d.exerciseCount === 0 ? (
                    <div className="text-xs" style={{ color: INK_FAINT, fontFamily: MONO }}>Rest day</div>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {Object.entries(d.byMuscle).map(([mgId, exNames]) => {
                        const mg = MUSCLE_GROUPS.find((m) => m.id === mgId);
                        return (
                          <div key={mgId} className="flex items-start gap-2">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide flex-shrink-0" style={{ backgroundColor: `${mg?.color || INK_FAINT}22`, color: mg?.color || INK_FAINT, fontFamily: MONO }}>{mg?.label || mgId}</span>
                            <span className="text-xs pt-0.5" style={{ color: INK_DIM, fontFamily: MONO }}>{exNames.join(", ")}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-[0.12em] mb-2 flex items-center gap-2 font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}><Footprints size={13} /> Running Distance This Week</div>
            <div style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }} className="p-3 rounded-[4px]">
              <ResponsiveContainer width="100%" height={170}>
                <BarChart data={runByDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CARD_LINE} vertical={false} />
                  <XAxis dataKey="day" stroke={INK_FAINT} fontSize={11} tickLine={false} axisLine={{ stroke: CARD_LINE }} />
                  <YAxis stroke={INK_FAINT} fontSize={11} tickLine={false} axisLine={false} width={40} />
                  <Tooltip contentStyle={{ backgroundColor: PAPER_HI, border: `1px solid ${CARD_LINE}`, fontSize: 12, borderRadius: 4, fontFamily: MONO }} labelStyle={{ color: INK }} formatter={(v) => [`${v} mi`, "Distance"]} />
                  <Bar dataKey="distance" fill={SLATE} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {exerciseNames.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="text-[11px] uppercase tracking-[0.12em] flex items-center gap-2 font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}><TrendingUp size={13} /> Exercise Trend</div>
                <select value={selectedExercise} onChange={(e) => setSelectedExercise(e.target.value)} className="text-xs px-2 py-1.5 rounded-[3px]" style={inputStyle}>
                  {exerciseNames.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}` }} className="p-3 rounded-[4px]">
                <ResponsiveContainer width="100%" height={170}>
                  <LineChart data={exerciseTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke={CARD_LINE} vertical={false} />
                    <XAxis dataKey="date" stroke={INK_FAINT} fontSize={11} tickLine={false} axisLine={{ stroke: CARD_LINE }} />
                    <YAxis stroke={INK_FAINT} fontSize={11} tickLine={false} axisLine={false} width={40} />
                    <Tooltip contentStyle={{ backgroundColor: PAPER_HI, border: `1px solid ${CARD_LINE}`, fontSize: 12, borderRadius: 4, fontFamily: MONO }} labelStyle={{ color: INK }} />
                    <Line type="monotone" dataKey="maxWeight" stroke={RUST} strokeWidth={2.5} dot={{ fill: RUST, r: 4 }} name="Max Weight" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ================= AI COACH =================
async function gatherRecentContext(user) {
  const since = addDays(todayISO(), -7);

  const [sKeys, rKeys, cKeys, wKeys, foodKeys, profile] = await Promise.all([
    safeList(`strength:${user.name}:`, false),
    safeList(`run:${user.name}:`, false),
    safeList(`foodlog:${user.name}:`, false),
    safeList(`weight:${user.name}:`, false),
    safeList("food:", true),
    safeGet(`profile:${user.name}`, false),
  ]);
  const [sAllRaw, rAllRaw, cAllRaw, wAllRaw, foodAllRaw] = await Promise.all([
    Promise.all(sKeys.map((k) => safeGet(k, false))),
    Promise.all(rKeys.map((k) => safeGet(k, false))),
    Promise.all(cKeys.map((k) => safeGet(k, false))),
    Promise.all(wKeys.map((k) => safeGet(k, false))),
    Promise.all(foodKeys.map((k) => safeGet(k, true))),
  ]);

  const sRecent = sAllRaw.filter(Boolean).filter((s) => s.date >= since).sort((a, b) => (a.date < b.date ? -1 : 1));
  const rRecent = rAllRaw.filter(Boolean).filter((r) => r.date >= since).sort((a, b) => (a.date < b.date ? -1 : 1));
  const cRecent = cAllRaw.filter(Boolean).filter((e) => e.date >= since);
  const wAll = wAllRaw.filter(Boolean).sort((a, b) => (a.date < b.date ? -1 : 1));
  const foodAll = foodAllRaw.filter(Boolean);

  const strengthLines = sRecent.map((s) => {
    const setsStr = s.sets.map((x) => (s.bodyweight ? `${x.reps} reps` : `${x.weight}lb×${x.reps}`)).join(", ");
    return `${s.date} — ${s.exercise} [${s.muscleGroup || "unspecified"}] (${s.machine}): ${setsStr}${s.isPR ? " [PR]" : ""}`;
  }).join("\n") || "No strength sessions logged in the last 7 days.";

  const runLines = rRecent.map((r) => {
    const paceSec = r.distance ? r.seconds / r.distance : 0;
    const pace = paceSec ? `${Math.floor(paceSec / 60)}:${String(Math.round(paceSec % 60)).padStart(2, "0")}/mi` : "--";
    return `${r.date} — ${r.runType || "run"}: ${r.distance}mi in ${Math.round(r.seconds / 60)}min (pace ${pace})${r.elevation ? `, ${r.elevation}ft elevation` : ""}${r.avgHR ? `, avg HR ${r.avgHR}` : ""}`;
  }).join("\n") || "No runs logged in the last 7 days.";

  const byDay = {};
  cRecent.forEach((e) => { byDay[e.date] = byDay[e.date] || []; byDay[e.date].push(e); });
  const calLines = Object.entries(byDay).sort().map(([date, items]) => {
    const dayTotal = items.reduce((acc, e) => ({ calories: acc.calories + e.calories, protein: acc.protein + e.protein, fiber: acc.fiber + (e.fiber || 0) }), { calories: 0, protein: 0, fiber: 0 });
    const itemLines = items.map((e) => `    - [${e.meal || "snack"}] ${e.name}: ${e.calories} cal, ${e.protein}p/${e.fiber || 0}fib`).join("\n");
    return `${date} — total ${Math.round(dayTotal.calories)} cal, ${Math.round(dayTotal.protein)}p/${Math.round(dayTotal.fiber)}fib\n${itemLines}`;
  }).join("\n") || "No food logged in the last 7 days.";

  const foodListLines = foodAll.map((f) => `${f.name} (macros per ${f.servingAmount || 100}${f.servingUnit || "g"}): ${f.calories} cal, ${f.protein}p/${f.fiber || 0}fib`).join("\n") || "No foods in the shared family list yet.";

  const weightLines = wAll.slice(0, 6).map((w) => `${w.date} — ${w.weight} lb${w.note ? ` (${w.note})` : ""}`).join("\n") || "No weight check-ins logged yet.";

  const profileLines = profile
    ? `${profile.sex}, age ${profile.age}, ${profile.weightLb}lb (goal: ${profile.goalWeightLb}lb), activity level: ${profile.activityLevel}\nDaily targets — Calories: ${profile.calorieTarget}, Protein: ${profile.proteinTarget}g, Fiber: ${profile.fiberTarget}g\nWeekly training goals — Strength: ${profile.weeklyStrengthTarget} sessions/wk, Running: ${profile.weeklyMilesTarget} mi/wk`
    : "No profile set up yet — using generic defaults.";

  return { strengthLines, runLines, calLines, foodListLines, weightLines, profileLines };
}

function ChatMessage({ role, content }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className="max-w-[85%] px-3.5 py-2.5 rounded-[6px] text-sm leading-relaxed whitespace-pre-wrap" style={{
        backgroundColor: isUser ? RUST : PAPER_DIM,
        color: isUser ? PAPER_HI : INK,
        border: isUser ? "none" : `1.5px solid ${CARD_LINE}`,
        fontFamily: isUser ? MONO : "inherit",
      }}>
        {content}
      </div>
    </div>
  );
}

function CoachChat({ user, open, onClose, onPlanSaved }) {
  const [messages, setMessages] = useState([
    { role: "assistant", content: `Hey ${user.displayName.split(" ")[0]} — I can see your last 7 days of lifts, runs, meals, and weigh-ins. Ask me about your training, form, what to eat, how to structure a session, or club exercises together.` },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const send = async (overrideText, wantsPlan = false) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;
    const newMessages = [...messages, { role: "user", content: text }];
    setMessages(newMessages);
    setInput("");
    setSending(true);

    try {
      const ctx = await gatherRecentContext(user);
      const planInstruction = wantsPlan ? `

This is a diet plan request. After your conversational explanation, append a fenced code block labeled exactly \`\`\`dietplan containing ONLY valid JSON (no comments) in this exact shape:
{"days": [{"label": "Day 1", "meals": [{"meal": "breakfast", "items": [{"name": "string", "calories": number, "protein": number, "fiber": number}]}]}]}
Use "breakfast", "lunch", "dinner", or "snack" for meal keys. Cover 1-3 days. Reuse real foods (with their real macros) from the logged history or shared food list wherever they fit; only invent new items to fill a genuine gap. Keep the JSON block separate from your prose explanation — the prose comes first, then the code block.` : "";

      const systemPrompt = `You are an encouraging, knowledgeable strength & endurance coach embedded inside "Ledger," a personal training-log app. You are talking to ${user.displayName}.

You have access to their profile and targets, last 7 days of logged data below, including specific foods eaten each day, the family's shared food list, and recent weekly weigh-ins. This user tracks only calories, protein, and fiber — not carbs or fat — so frame all nutrition feedback around those three. Use it when relevant — spot patterns, stalls, imbalances, or good progress in training, check whether they're hitting their daily calorie/protein/fiber targets and weekly training goals, correlate weight trend with training load and nutrition, and give food-specific feedback: comment on actual meals logged, suggest swaps using foods already in the shared list, and flag if fueling doesn't match training load or targets. When asked general training or nutrition questions (exercise selection, form, programming, meal timing), answer with real expertise and concrete advice.

If they ask for a diet plan, build it to fit their daily calorie and macro targets, using what they've actually been eating — reuse foods from their logged history and the shared family food list wherever they reasonably fit, rather than inventing a generic meal plan. Only introduce new foods to fill a real gap, and say clearly why each addition is there.${planInstruction}

Keep responses conversational and concise. Don't be preachy or over-hedge with disclaimers. If something looks like injury risk, overtraining, or a real nutritional gap, mention it briefly and suggest a professional, but don't dwell on it.

=== PROFILE & TARGETS ===
${ctx.profileLines}

=== STRENGTH (last 7 days) ===
${ctx.strengthLines}

=== RUNNING (last 7 days) ===
${ctx.runLines}

=== FOOD LOGGED BY DAY (last 7 days, with individual items) ===
${ctx.calLines}

=== SHARED FAMILY FOOD LIST ===
${ctx.foodListLines}

=== RECENT WEIGH-INS ===
${ctx.weightLines}`;

      const apiMessages = newMessages.map((m) => ({ role: m.role, content: m.content }));
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-4-6", max_tokens: 1800, system: systemPrompt, messages: apiMessages }),
      });
      const data = await response.json();
      const textBlocks = (data.content || []).filter((b) => b.type === "text").map((b) => b.text);
      let replyText = textBlocks.join("\n") || "Sorry, I couldn't generate a response — try again.";

      let savedPlan = false;
      const planMatch = replyText.match(/```dietplan\s*([\s\S]*?)```/);
      if (planMatch) {
        try {
          const parsed = JSON.parse(planMatch[1].trim());
          if (parsed && Array.isArray(parsed.days)) {
            await safeSet(`dietplan:${user.name}`, { ...parsed, savedAt: Date.now() }, false);
            savedPlan = true;
            onPlanSaved?.();
          }
        } catch {}
        replyText = replyText.replace(/```dietplan\s*[\s\S]*?```/, "").trim();
      }
      if (savedPlan) replyText += "\n\nSaved to your Diet Plan section in the Calories tab — you can log any item straight from there.";

      setMessages((m) => [...m, { role: "assistant", content: replyText }]);
    } catch (err) {
      setMessages((m) => [...m, { role: "assistant", content: "Something went wrong reaching the coach. Try again in a moment." }]);
    } finally {
      setSending(false);
    }
  };

  const reviewWeek = () => send("Review my last 7 days across strength, running, and nutrition — including specific comments on the meals I've actually logged and how my weight trend looks. What's going well, what should I watch, and what would you suggest for the coming week?");
  const dietPlan = () => send("Based on what I've actually been eating this week, build me a simple diet plan for the next few days. Prefer foods already in the shared family food list where they fit, and only suggest new foods where there's a real gap. Structure it by meal, and briefly explain why it fits my training load and macros.", true);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" style={{ backgroundColor: "rgba(35,32,26,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-md h-[85vh] sm:h-[600px] flex flex-col rounded-t-[10px] sm:rounded-[10px] overflow-hidden"
        style={{ backgroundColor: PAPER, border: `1.5px solid ${CARD_LINE}`, boxShadow: "0 -20px 50px -20px rgba(35,32,26,0.35)" }}>

        <div className="flex items-center justify-between px-4 py-3.5" style={{ borderBottom: `1.5px solid ${CARD_LINE}`, backgroundColor: PAPER_DIM }}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: `${RUST}18` }}>
              <Sparkles size={14} color={RUST} />
            </div>
            <div>
              <div className="text-sm font-semibold" style={{ color: INK, fontFamily: SERIF }}>Coach</div>
              <div className="text-[10px]" style={{ color: INK_FAINT, fontFamily: MONO }}>Knows your last 7 days</div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setMessages(messages.slice(0, 1))} title="Reset chat" className="p-1.5 rounded-[3px]" style={{ color: INK_FAINT }}><RotateCcw size={14} /></button>
            <button onClick={onClose} className="p-1.5 rounded-[3px]" style={{ color: INK_FAINT }}><X size={18} /></button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {messages.map((m, i) => <ChatMessage key={i} role={m.role} content={m.content} />)}
          {sending && (
            <div className="flex justify-start">
              <div className="px-3.5 py-2.5 rounded-[6px] text-sm" style={{ backgroundColor: PAPER_DIM, color: INK_DIM, border: `1.5px solid ${CARD_LINE}` }}>
                <span className="inline-flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: INK_FAINT, animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: INK_FAINT, animationDelay: "150ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: INK_FAINT, animationDelay: "300ms" }} />
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="p-3 flex flex-col gap-2" style={{ borderTop: `1.5px solid ${CARD_LINE}` }}>
          {messages.length <= 1 && (
            <div className="flex gap-1.5 flex-wrap">
              <button onClick={reviewWeek} disabled={sending} className="text-xs font-semibold px-3 py-2 rounded-[4px] flex items-center gap-1.5 disabled:opacity-40" style={{ backgroundColor: `${RUST}14`, color: RUST, border: `1.5px solid ${RUST}33`, fontFamily: MONO }}>
                <TrendingUp size={13} /> Review my week
              </button>
              <button onClick={dietPlan} disabled={sending} className="text-xs font-semibold px-3 py-2 rounded-[4px] flex items-center gap-1.5 disabled:opacity-40" style={{ backgroundColor: `${MOSS}14`, color: MOSS, border: `1.5px solid ${MOSS}33`, fontFamily: MONO }}>
                <ClipboardList size={13} /> Build a diet plan
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Ask about form, programming, your data…"
              disabled={sending}
              className="flex-1 px-3.5 py-2.5 text-sm rounded-full outline-none"
              style={{ backgroundColor: PAPER_HI, border: `1.5px solid ${CARD_LINE}`, color: INK, fontFamily: MONO }}
            />
            <button onClick={() => send()} disabled={sending || !input.trim()} className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 disabled:opacity-40" style={{ backgroundColor: RUST, color: PAPER_HI }}>
              <Send size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CoachButton({ onClick }) {
  return (
    <button onClick={onClick} className="fixed bottom-5 right-5 z-40 w-14 h-14 rounded-full flex items-center justify-center transition-transform hover:scale-105"
      style={{ backgroundColor: RUST, boxShadow: `0 6px 20px -6px rgba(181,74,52,0.5), 0 1px 0 ${RUST_DIM}` }}>
      <MessageCircle size={21} color={PAPER_HI} strokeWidth={2.2} />
    </button>
  );
}

// ================= MAIN APP =================
export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [checkingProfile, setCheckingProfile] = useState(false);
  const [tab, setTab] = useState("strength");
  const [selectedDay, setSelectedDay] = useState(todayISO());
  const [weekStart, setWeekStart] = useState(startOfWeek(todayISO()));
  const [strengthDays, setStrengthDays] = useState(new Set());
  const [runDays, setRunDays] = useState(new Set());
  const [calorieDays, setCalorieDays] = useState(new Set());
  const [coachOpen, setCoachOpen] = useState(false);
  const [planRefreshKey, setPlanRefreshKey] = useState(0);

  useEffect(() => { setCheckingSession(false); }, []);

  const handleLogin = useCallback(async (userRecord) => {
    setUser(userRecord);
    setCheckingProfile(true);
    const existingProfile = await safeGet(`profile:${userRecord.name}`, false);
    setProfile(existingProfile);
    setCheckingProfile(false);
  }, []);

  const loadWeekDots = useCallback(async () => {
    if (!user) return;
    const [sKeys, rKeys, cKeys] = await Promise.all([
      safeList(`strength:${user.name}:`, false),
      safeList(`run:${user.name}:`, false),
      safeList(`foodlog:${user.name}:`, false),
    ]);
    const [sItems, rItems, cItems] = await Promise.all([
      Promise.all(sKeys.map((k) => safeGet(k, false))),
      Promise.all(rKeys.map((k) => safeGet(k, false))),
      Promise.all(cKeys.map((k) => safeGet(k, false))),
    ]);
    setStrengthDays(new Set(sItems.filter(Boolean).map((x) => x.date)));
    setRunDays(new Set(rItems.filter(Boolean).map((x) => x.date)));
    setCalorieDays(new Set(cItems.filter(Boolean).map((x) => x.date)));
  }, [user]);

  useEffect(() => { loadWeekDots(); }, [loadWeekDots, tab]);

  if (checkingSession) return null;
  if (!user) return <div className="w-full h-full" style={{ backgroundColor: PAPER, fontFamily: "'Inter', system-ui, sans-serif" }}><LoginScreen onLogin={handleLogin} /></div>;
  if (checkingProfile) return <div className="w-full h-full" style={{ backgroundColor: PAPER }} />;
  if (!profile) return <div className="w-full h-full" style={{ backgroundColor: PAPER, fontFamily: "'Inter', system-ui, sans-serif" }}><Onboarding user={user} onComplete={setProfile} /></div>;

  const tabs = [
    { id: "strength", label: "Strength", icon: Dumbbell },
    { id: "running", label: "Running", icon: Footprints },
    { id: "calories", label: "Calories", icon: Utensils },
    { id: "progress", label: "Progress", icon: TrendingUp },
  ];

  return (
    <div className="w-full h-full flex flex-col" style={{ backgroundColor: PAPER, fontFamily: "'Inter', system-ui, sans-serif", color: INK }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=JetBrains+Mono:wght@400;500;600;700&family=Inter:wght@400;500;600&display=swap');
        * { font-family: 'Inter', system-ui, sans-serif; box-sizing: border-box; }
        select { -webkit-appearance: none; appearance: none; }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-thumb { background: ${CARD_LINE}; border-radius: 4px; }
        input[type=range] { height: 4px; border-radius: 4px; background: ${CARD_LINE}; }
        input[type=date] { color-scheme: dark; }
      `}</style>

      <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: `1.5px solid ${CARD_LINE}`, backgroundColor: PAPER_DIM }}>
        <div className="flex items-center gap-1.5">
          <div className="text-[10px] uppercase tracking-[0.25em] font-semibold" style={{ color: RUST, fontFamily: MONO }}>Training Log</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: INK_DIM, fontFamily: MONO }}><User size={14} /> {user.displayName}</div>
          <button onClick={() => setUser(null)} style={{ color: INK_FAINT }}><LogOut size={16} /></button>
        </div>
      </div>

      <WeekStrip weekStart={weekStart} strengthDays={strengthDays} runDays={runDays} calorieDays={calorieDays} onSelectDay={setSelectedDay} selectedDay={selectedDay}
        onPrev={() => setWeekStart((w) => addDays(w, -7))} onNext={() => setWeekStart((w) => addDays(w, 7))} />

      <div className="flex" style={{ borderBottom: `1.5px solid ${CARD_LINE}`, backgroundColor: PAPER }}>
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className="flex-1 flex flex-col items-center gap-1 py-2.5 transition-colors relative"
            style={{ color: tab === t.id ? RUST : INK_FAINT }}>
            <t.icon size={16} />
            <span className="text-[10px] uppercase tracking-wider font-semibold" style={{ fontFamily: MONO }}>{t.label}</span>
            {tab === t.id && <div className="absolute bottom-0 left-1/4 right-1/4 h-0.5 rounded-full" style={{ backgroundColor: RUST }} />}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === "strength" && <StrengthTab user={user} selectedDay={selectedDay} weekStart={weekStart} profile={profile} key="strength" />}
        {tab === "running" && <RunningTab user={user} selectedDay={selectedDay} weekStart={weekStart} profile={profile} key="running" />}
        {tab === "calories" && <CaloriesTab user={user} selectedDay={selectedDay} profile={profile} key={`calories-${planRefreshKey}`} />}
        {tab === "progress" && <ProgressTab user={user} weekStart={weekStart} profile={profile} onProfileUpdate={setProfile} key="progress" />}
      </div>

      <CoachButton onClick={() => setCoachOpen(true)} />
      <CoachChat user={user} open={coachOpen} onClose={() => setCoachOpen(false)} onPlanSaved={() => setPlanRefreshKey((k) => k + 1)} />
    </div>
  );
}
