import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, ActivityIndicator, Pressable } from "react-native";
import { Plus, X, Check, Award, Trophy, Trash2, Pencil } from "lucide-react-native";
import * as api from "@/lib/api";
import { uid, fmtDate, addDays, todayISO, DAYS, MUSCLE_GROUPS, randomMotivation } from "@/lib/domain";
import { Btn, Chip, Field, IconBtn, Input, LogCard } from "@/components/primitives";
import type { Profile, StrengthSession, SetRow } from "@/lib/types";
import { PAPER_HI, PAPER_DIM, CARD_LINE, INK, INK_DIM, INK_FAINT, RUST, RUST_DIM, GOLD, MOSS, MONO, MONO_MED, SERIF } from "@/theme";

interface ExerciseDraft {
  key: string;
  machine: string;
  exercise: string;
  bodyweight: boolean;
  muscleGroup: string;
  sets: { weight: string; reps: string }[];
}
interface RecentExercise { exercise: string; machine: string; muscleGroup: string; bodyweight: boolean; }

const blankExercise = (): ExerciseDraft => ({ key: uid(), machine: "", exercise: "", bodyweight: false, muscleGroup: "chest", sets: [{ weight: "", reps: "" }] });

function SuggestionDropdown<T>({ items, getLabel, getBadge, onPick }: {
  items: T[]; getLabel: (item: T) => string; getBadge?: (item: T) => { label: string; color: string } | null; onPick: (item: T) => void;
}) {
  return (
    <View style={{ position: "absolute", top: "100%", left: 0, right: 0, marginTop: 4, backgroundColor: PAPER_DIM, borderWidth: 1.5, borderColor: CARD_LINE, borderRadius: 4, overflow: "hidden", zIndex: 30, elevation: 6 }}>
      {items.map((item, i) => {
        const badge = getBadge?.(item);
        return (
          <Pressable
            key={getLabel(item) + i}
            onPress={() => onPick(item)}
            style={{ paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: i < items.length - 1 ? 1 : 0, borderBottomColor: CARD_LINE, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
          >
            <Text style={{ fontSize: 13, color: INK, fontFamily: MONO }} numberOfLines={1}>{getLabel(item)}</Text>
            {badge && <Text style={{ fontSize: 9, fontWeight: "700", color: badge.color, fontFamily: MONO, marginLeft: 8 }}>{badge.label}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

function ExerciseFormBlock({
  ex, exIdx, removable, recentExercises, recentMachines, onUpdate, onPickRecent, onPickMachine, onAddSet, onUpdateSet, onRemoveSet, onRemove,
}: {
  ex: ExerciseDraft; exIdx: number; removable: boolean; recentExercises: RecentExercise[]; recentMachines: string[];
  onUpdate: (field: keyof ExerciseDraft, val: string | boolean) => void;
  onPickRecent: (r: RecentExercise) => void;
  onPickMachine: (m: string) => void;
  onAddSet: () => void; onUpdateSet: (i: number, field: "weight" | "reps", val: string) => void; onRemoveSet: (i: number) => void; onRemove: () => void;
}) {
  const [activeField, setActiveField] = useState<"machine" | "exercise" | null>(null);

  const filterByQuery = <T,>(pool: T[], query: string, textOf: (item: T) => string): T[] => {
    const q = query.trim().toLowerCase();
    const filtered = q ? pool.filter((item) => textOf(item).toLowerCase().includes(q)) : pool;
    return filtered.slice(0, 6);
  };
  const pickExercise = (r: RecentExercise) => { onPickRecent(r); setActiveField(null); };
  const pickMachine = (m: string) => { onPickMachine(m); setActiveField(null); };
  const blurLater = (field: "machine" | "exercise") => setTimeout(() => setActiveField((f) => (f === field ? null : f)), 150);

  const machineSuggestions = activeField === "machine" ? filterByQuery(recentMachines, ex.machine, (m) => m) : [];
  const exerciseSuggestions = activeField === "exercise" ? filterByQuery(recentExercises, ex.exercise, (r) => r.exercise) : [];

  return (
    <View style={{ padding: 16, gap: 16, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_FAINT, fontFamily: MONO_MED }}>Exercise {exIdx + 1}</Text>
        {removable && (
          <Btn variant="text" onPress={onRemove}>
            <Trash2 size={13} color={RUST_DIM} />
            <Text style={{ color: RUST_DIM, fontFamily: MONO_MED, fontSize: 12, fontWeight: "600" }}> Remove</Text>
          </Btn>
        )}
      </View>
      <Btn variant={ex.bodyweight ? "primary" : "ghost"} onPress={() => onUpdate("bodyweight", !ex.bodyweight)}>Bodyweight Exercise</Btn>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {!ex.bodyweight && (
          <View style={{ flex: 1, zIndex: activeField === "machine" ? 20 : 1 }}>
            <Field label="Machine / Equipment">
              <Input
                value={ex.machine} onChangeText={(t) => onUpdate("machine", t)} placeholder="e.g. Cable Row, Barbell"
                onFocus={() => setActiveField("machine")} onBlur={() => blurLater("machine")}
              />
            </Field>
            {activeField === "machine" && machineSuggestions.length > 0 && (
              <SuggestionDropdown items={machineSuggestions} getLabel={(m) => m} onPick={pickMachine} />
            )}
          </View>
        )}
        <View style={{ flex: 1, zIndex: activeField === "exercise" ? 20 : 1 }}>
          <Field label="Exercise">
            <Input
              value={ex.exercise} onChangeText={(t) => onUpdate("exercise", t)} placeholder="e.g. Seated Row"
              onFocus={() => setActiveField("exercise")} onBlur={() => blurLater("exercise")}
            />
          </Field>
          {activeField === "exercise" && exerciseSuggestions.length > 0 && (
            <SuggestionDropdown
              items={exerciseSuggestions} getLabel={(r) => r.exercise}
              getBadge={(r) => { const mg = MUSCLE_GROUPS.find((m) => m.id === r.muscleGroup); return mg ? { label: mg.label, color: mg.color } : null; }}
              onPick={pickExercise}
            />
          )}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Muscle Group</Text>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          {MUSCLE_GROUPS.map((mg) => <Chip key={mg.id} active={ex.muscleGroup === mg.id} color={mg.color} onPress={() => onUpdate("muscleGroup", mg.id)}>{mg.label}</Chip>)}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Sets</Text>
        {ex.sets.map((row, i) => (
          <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ fontSize: 12, width: 20, fontWeight: "600", color: INK_FAINT, fontFamily: MONO }}>{i + 1}</Text>
            {!ex.bodyweight && <Input placeholder="Weight (lb)" value={row.weight} onChangeText={(t) => onUpdateSet(i, "weight", t.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" style={{ flex: 1 }} />}
            <Input placeholder="Reps" value={row.reps} onChangeText={(t) => onUpdateSet(i, "reps", t.replace(/[^0-9]/g, ""))} keyboardType="number-pad" style={{ flex: 1 }} />
            {ex.sets.length > 1 && <IconBtn icon={X} onPress={() => onRemoveSet(i)} size={16} />}
          </View>
        ))}
        <Btn variant="text" onPress={onAddSet}><Text style={{ color: RUST, fontFamily: MONO_MED, fontSize: 12, fontWeight: "600" }}>+ Add set</Text></Btn>
      </View>
    </View>
  );
}

export function StrengthTab({ selectedDay, weekStart, profile }: { selectedDay: string; weekStart: string; profile: Profile | null }) {
  const [sessions, setSessions] = useState<StrengthSession[]>([]);
  const [allSessions, setAllSessions] = useState<StrengthSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [exercises, setExercises] = useState<ExerciseDraft[]>([blankExercise()]);
  const [justSavedPR, setJustSavedPR] = useState(false);
  const [milestoneHit, setMilestoneHit] = useState(false);
  const [motivation, setMotivation] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const all = await api.listStrength();
      setAllSessions(all);
      setSessions([...all].sort((a, b) => (a.date < b.date ? 1 : -1)));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const recentExercises = useMemo<RecentExercise[]>(() => {
    const since = addDays(todayISO(), -7);
    const seen = new Map<string, RecentExercise>();
    [...allSessions].filter((s) => s.date >= since).sort((a, b) => (a.date < b.date ? 1 : -1)).forEach((s) => {
      const key = s.exercise.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, { exercise: s.exercise, machine: s.machine === "Bodyweight" ? "" : s.machine, muscleGroup: s.muscleGroup || "chest", bodyweight: s.bodyweight });
      }
    });
    return [...seen.values()];
  }, [allSessions]);

  const recentMachines = useMemo<string[]>(() => {
    const since = addDays(todayISO(), -7);
    const seen = new Map<string, string>();
    [...allSessions].filter((s) => s.date >= since && s.machine && s.machine !== "Bodyweight").sort((a, b) => (a.date < b.date ? 1 : -1)).forEach((s) => {
      const key = s.machine.trim().toLowerCase();
      if (!seen.has(key)) seen.set(key, s.machine.trim());
    });
    return [...seen.values()];
  }, [allSessions]);

  const addExerciseBlock = () => setExercises((ex) => [...ex, blankExercise()]);
  const removeExerciseBlock = (key: string) => setExercises((ex) => ex.filter((e) => e.key !== key));
  const updateExercise = (key: string, field: keyof ExerciseDraft, val: string | boolean) => setExercises((ex) => ex.map((e) => (e.key === key ? { ...e, [field]: val } : e)));
  const pickRecent = (key: string, r: RecentExercise) => setExercises((ex) => ex.map((e) => (e.key === key ? { ...e, exercise: r.exercise, machine: r.machine, muscleGroup: r.muscleGroup, bodyweight: r.bodyweight } : e)));
  const pickMachine = (key: string, m: string) => setExercises((ex) => ex.map((e) => (e.key === key ? { ...e, machine: m } : e)));
  const addSetRow = (key: string) => setExercises((ex) => ex.map((e) => (e.key === key ? { ...e, sets: [...e.sets, { weight: "", reps: "" }] } : e)));
  const updateSet = (key: string, i: number, field: "weight" | "reps", val: string) => setExercises((ex) => ex.map((e) => (e.key === key ? { ...e, sets: e.sets.map((row, idx) => (idx === i ? { ...row, [field]: val } : row)) } : e)));
  const removeSet = (key: string, i: number) => setExercises((ex) => ex.map((e) => (e.key === key ? { ...e, sets: e.sets.filter((_, idx) => idx !== i) } : e)));

  const priorBestFor = (exName: string, excludeId?: string) => {
    const prior = allSessions.filter((s) => s.exercise.toLowerCase() === exName.toLowerCase() && s.id !== excludeId);
    if (!prior.length) return 0;
    return Math.max(...prior.flatMap((s) => s.sets.map((x) => x.weight)));
  };

  const resetForm = () => { setExercises([blankExercise()]); setShowForm(false); setEditingId(null); };

  const startEdit = (session: StrengthSession) => {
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

  const weekDates = weekStart ? DAYS.map((_, i) => addDays(weekStart, i)) : [];
  const strengthTarget = profile?.weeklyStrengthTarget ?? 0;
  const sessionCountOf = (list: StrengthSession[]) => new Set(list.filter((s) => weekDates.includes(s.date)).map((s) => `${s.date}-${s.id}`)).size;

  const announceOutcome = (before: number, after: number, anyPR: boolean) => {
    if (anyPR) { setJustSavedPR(true); setTimeout(() => setJustSavedPR(false), 3000); }
    if (strengthTarget > 0 && before < strengthTarget && after >= strengthTarget) {
      setMilestoneHit(true);
      setTimeout(() => setMilestoneHit(false), 3500);
    } else if (!anyPR) {
      setMotivation(randomMotivation());
      setTimeout(() => setMotivation(null), 3000);
    }
  };

  const save = async () => {
    const countBefore = sessionCountOf(sessions);
    if (editingId) {
      const ex = exercises[0];
      if (!ex.exercise.trim() || (!ex.machine.trim() && !ex.bodyweight)) return;
      const validSets = ex.sets.filter((s) => s.reps !== "" && (ex.bodyweight || s.weight !== ""));
      if (validSets.length === 0) return;
      const setRows: SetRow[] = validSets.map((s) => ({ weight: Number(s.weight || 0), reps: Number(s.reps) }));
      const newMax = Math.max(...setRows.map((s) => s.weight));
      const isPR = !ex.bodyweight && newMax > priorBestFor(ex.exercise.trim(), editingId);
      await api.updateStrength(editingId, {
        date: selectedDay,
        machine: ex.bodyweight ? "Bodyweight" : ex.machine.trim(),
        exercise: ex.exercise.trim(), bodyweight: ex.bodyweight, muscleGroup: ex.muscleGroup || "chest",
        sets: setRows, isPR,
      });
      resetForm();
      const all = await api.listStrength();
      setAllSessions(all);
      const sorted = [...all].sort((a, b) => (a.date < b.date ? 1 : -1));
      setSessions(sorted);
      announceOutcome(countBefore, sessionCountOf(sorted), isPR);
      return;
    }
    let anySaved = false, anyPR = false;
    for (const ex of exercises) {
      if (!ex.exercise.trim() || (!ex.machine.trim() && !ex.bodyweight)) continue;
      const validSets = ex.sets.filter((s) => s.reps !== "" && (ex.bodyweight || s.weight !== ""));
      if (validSets.length === 0) continue;
      const setRows: SetRow[] = validSets.map((s) => ({ weight: Number(s.weight || 0), reps: Number(s.reps) }));
      const newMax = Math.max(...setRows.map((s) => s.weight));
      const isPR = !ex.bodyweight && newMax > priorBestFor(ex.exercise.trim());
      await api.createStrength({
        date: selectedDay,
        machine: ex.bodyweight ? "Bodyweight" : ex.machine.trim(),
        exercise: ex.exercise.trim(), bodyweight: ex.bodyweight, muscleGroup: ex.muscleGroup || "chest",
        sets: setRows, isPR,
      });
      anySaved = true;
      if (isPR) anyPR = true;
    }
    if (!anySaved) return;
    resetForm();
    const all = await api.listStrength();
    setAllSessions(all);
    const sorted = [...all].sort((a, b) => (a.date < b.date ? 1 : -1));
    setSessions(sorted);
    announceOutcome(countBefore, sessionCountOf(sorted), anyPR);
  };

  const removeSession = async (id: string) => { await api.deleteStrength(id); if (editingId === id) resetForm(); load(); };
  const daySessions = sessions.filter((s) => s.date === selectedDay);
  const weekSessionCount = sessionCountOf(sessions);

  return (
    <View style={{ gap: 16 }}>
      {strengthTarget > 0 && (
        <View style={{ padding: 16, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, borderTopWidth: 3, borderTopColor: RUST }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>This Week</Text>
            <Text style={{ fontSize: 14, fontWeight: "600", color: weekSessionCount >= strengthTarget ? MOSS : RUST, fontFamily: MONO }}>{weekSessionCount} / {strengthTarget} sessions</Text>
          </View>
          <View style={{ height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: CARD_LINE }}>
            <View style={{ height: "100%", borderRadius: 3, width: `${Math.min(100, (weekSessionCount / strengthTarget) * 100)}%`, backgroundColor: weekSessionCount >= strengthTarget ? MOSS : RUST }} />
          </View>
        </View>
      )}
      {justSavedPR && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 4, backgroundColor: `${GOLD}22`, borderWidth: 1.5, borderColor: GOLD }}>
          <Award size={17} color={GOLD} />
          <Text style={{ fontSize: 14, fontWeight: "600", color: GOLD, fontFamily: MONO }}>New personal record!</Text>
        </View>
      )}
      {milestoneHit && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 4, backgroundColor: `${GOLD}22`, borderWidth: 1.5, borderColor: GOLD }}>
          <Trophy size={17} color={GOLD} />
          <Text style={{ fontSize: 14, fontWeight: "600", color: GOLD, fontFamily: MONO }}>Weekly strength goal hit — great week!</Text>
        </View>
      )}
      {motivation && !justSavedPR && !milestoneHit && (
        <Text style={{ fontSize: 12, fontWeight: "600", color: MOSS, fontFamily: MONO, textAlign: "center" }}>{motivation}</Text>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 20, fontWeight: "600", color: INK, fontFamily: SERIF }}>{fmtDate(selectedDay)}</Text>
        <Btn variant={showForm ? "ghost" : "primary"} onPress={() => (showForm ? resetForm() : (setShowForm(true), setEditingId(null), setExercises([blankExercise()])))}>
          {showForm ? <X size={15} color={INK} /> : <Plus size={15} color="#211E19" />}
          <Text style={{ color: showForm ? INK : "#211E19", fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> {showForm ? "Cancel" : "Log Set"}</Text>
        </Btn>
      </View>

      {showForm && (
        <View style={{ gap: 12 }}>
          {editingId && <Text style={{ fontSize: 12, fontWeight: "600", color: INK_DIM, fontFamily: MONO }}>Editing entry — saving will update it in place.</Text>}
          {exercises.map((ex, exIdx) => (
            <ExerciseFormBlock key={ex.key} ex={ex} exIdx={exIdx} removable={exercises.length > 1} recentExercises={recentExercises} recentMachines={recentMachines}
              onUpdate={(field, val) => updateExercise(ex.key, field, val)}
              onPickRecent={(r) => pickRecent(ex.key, r)}
              onPickMachine={(m) => pickMachine(ex.key, m)}
              onAddSet={() => addSetRow(ex.key)}
              onUpdateSet={(i, field, val) => updateSet(ex.key, i, field, val)}
              onRemoveSet={(i) => removeSet(ex.key, i)}
              onRemove={() => removeExerciseBlock(ex.key)} />
          ))}
          {!editingId && <Btn variant="ghost" onPress={addExerciseBlock}>+ Add Another Exercise</Btn>}
          <Btn onPress={save}>
            <Check size={15} color="#211E19" />
            <Text style={{ color: "#211E19", fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> {editingId ? "Save Changes" : "Save Session"}</Text>
          </Btn>
        </View>
      )}

      <View style={{ gap: 10 }}>
        {loading ? <ActivityIndicator color={RUST} />
          : daySessions.length === 0 ? (
            <View style={{ paddingVertical: 32, alignItems: "center", borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, borderStyle: "dashed" }}>
              <Text style={{ fontSize: 14, color: INK_FAINT, fontFamily: MONO }}>No lifts logged for this day yet.</Text>
            </View>
          ) : daySessions.map((s) => {
            const mg = MUSCLE_GROUPS.find((m) => m.id === s.muscleGroup);
            return (
              <LogCard key={s.id} accent={s.isPR ? GOLD : (mg?.color || CARD_LINE)}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2, flexWrap: "wrap" }}>
                      <Text style={{ fontWeight: "600", fontSize: 15, color: INK, fontFamily: SERIF }}>{s.exercise}</Text>
                      {s.isPR && (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3, backgroundColor: `${GOLD}33` }}>
                          <Award size={10} color={GOLD} />
                          <Text style={{ fontSize: 10, fontWeight: "700", color: GOLD, fontFamily: MONO }}>PR</Text>
                        </View>
                      )}
                      {mg && (
                        <Text style={{ fontSize: 10, fontWeight: "700", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3, textTransform: "uppercase", letterSpacing: 0.5, color: mg.color, backgroundColor: `${mg.color}33`, fontFamily: MONO }}>{mg.label}</Text>
                      )}
                    </View>
                    <Text style={{ fontSize: 12, marginBottom: 8, color: INK_DIM, fontFamily: MONO }}>{s.machine}</Text>
                    <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                      {s.sets.map((set, i) => (
                        <Text key={i} style={{ fontSize: 12, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 3, color: INK, backgroundColor: PAPER_DIM, borderWidth: 1, borderColor: CARD_LINE, fontFamily: MONO }}>
                          {s.bodyweight ? `${set.reps} reps` : `${set.weight}lb × ${set.reps}`}
                        </Text>
                      ))}
                    </View>
                  </View>
                  <View style={{ flexDirection: "row", gap: 2 }}>
                    <IconBtn icon={Pencil} onPress={() => startEdit(s)} />
                    <IconBtn icon={Trash2} onPress={() => removeSession(s.id)} color={RUST_DIM} />
                  </View>
                </View>
              </LogCard>
            );
          })}
      </View>
    </View>
  );
}
