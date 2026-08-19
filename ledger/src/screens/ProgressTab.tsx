import { useEffect, useMemo, useState } from "react";
import { View, Text, ActivityIndicator, Pressable } from "react-native";
import { Dumbbell, Footprints, Flame, Award, TrendingUp } from "lucide-react-native";
import { BarChart, LineChart } from "react-native-gifted-charts";
import * as api from "@/lib/api";
import { DAYS, addDays, fmtDate, todayISO, MUSCLE_GROUPS } from "@/lib/domain";
import { StatCard } from "@/components/primitives";
import { GoalsPanel } from "./GoalsPanel";
import { WeightCheckIn } from "./WeightCheckIn";
import type { Profile, StrengthSession, RunEntry } from "@/lib/types";
import { PAPER_DIM, PAPER_HI, INK, CARD_LINE, INK_DIM, INK_FAINT, RUST, SLATE, GOLD, RUST_DIM, MONO, MONO_MED, SERIF } from "@/theme";

type SubTab = "training" | "goals" | "weight";

export function ProgressTab({ weekStart, profile, onProfileUpdate }: { weekStart: string; profile: Profile | null; onProfileUpdate: (p: Profile) => void }) {
  const [strengthAll, setStrengthAll] = useState<StrengthSession[]>([]);
  const [runsAll, setRunsAll] = useState<RunEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<SubTab>("training");
  const [selectedExercise, setSelectedExercise] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [s, r] = await Promise.all([api.listStrength(), api.listRuns()]);
        setStrengthAll(s);
        setRunsAll(r);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const weekDates = DAYS.map((_, i) => addDays(weekStart, i));
  const prevWeekStart = addDays(weekStart, -7);
  const prevWeekDates = DAYS.map((_, i) => addDays(prevWeekStart, i));

  const runByDay = useMemo(() => weekDates.map((iso) => {
    const dayRuns = runsAll.filter((r) => r.date === iso);
    return { value: Number(dayRuns.reduce((s, r) => s + r.distance, 0).toFixed(2)), label: iso.slice(8, 10) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [runsAll, weekStart]);

  const weekMilesFn = (dates: string[]) => runsAll.filter((r) => dates.includes(r.date)).reduce((s, r) => s + r.distance, 0);

  const dayBreakdown = useMemo(() => weekDates.map((iso) => {
    const daySessions = strengthAll.filter((s) => s.date === iso);
    const byMuscle: Record<string, string[]> = {};
    daySessions.forEach((s) => {
      const mg = s.muscleGroup || "chest";
      byMuscle[mg] = byMuscle[mg] || [];
      byMuscle[mg].push(s.exercise);
    });
    return { iso, dayLabel: DAYS[(new Date(iso + "T00:00:00").getDay() + 6) % 7], exerciseCount: daySessions.length, byMuscle };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [strengthAll, weekStart]);

  const thisMiles = weekMilesFn(weekDates), lastMiles = weekMilesFn(prevWeekDates);
  const milesDelta = lastMiles > 0 ? Math.round(((thisMiles - lastMiles) / lastMiles) * 100) : null;
  const prCount = strengthAll.filter((s) => s.isPR && weekDates.includes(s.date)).length;

  const streak = useMemo(() => {
    let count = 0, cursor = todayISO();
    const activeDates = new Set([...strengthAll.map((s) => s.date), ...runsAll.map((r) => r.date)]);
    while (activeDates.has(cursor)) { count++; cursor = addDays(cursor, -1); }
    return count;
  }, [strengthAll, runsAll]);

  const exerciseNames = useMemo(() => [...new Set(strengthAll.map((s) => s.exercise))].sort(), [strengthAll]);
  useEffect(() => { if (exerciseNames.length && !selectedExercise) setSelectedExercise(exerciseNames[0]); }, [exerciseNames, selectedExercise]);

  const exerciseTrend = useMemo(() => strengthAll.filter((s) => s.exercise === selectedExercise).sort((a, b) => (a.date > b.date ? 1 : -1)).slice(-12)
    .map((s) => ({ value: Math.max(...s.sets.map((x) => x.weight)), label: fmtDate(s.date).split(",")[1] })), [strengthAll, selectedExercise]);

  const recentPRs = useMemo(() => strengthAll.filter((s) => s.isPR).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5), [strengthAll]);

  return (
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: "row", gap: 4, padding: 4, borderRadius: 4, backgroundColor: PAPER_DIM }}>
        {([{ id: "training", label: "Training" }, { id: "goals", label: "Goals" }, { id: "weight", label: "Weigh-In" }] as { id: SubTab; label: string }[]).map((t) => (
          <Pressable key={t.id} onPress={() => setSubTab(t.id)} style={{ flex: 1, paddingVertical: 8, borderRadius: 3, alignItems: "center", backgroundColor: subTab === t.id ? INK : "transparent" }}>
            <Text style={{ fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 1, color: subTab === t.id ? PAPER_HI : INK_DIM, fontFamily: MONO }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {subTab === "weight" ? <WeightCheckIn /> : subTab === "goals" ? <GoalsPanel profile={profile} onProfileUpdate={onProfileUpdate} /> : loading ? <ActivityIndicator color={RUST} /> : (
        <View style={{ gap: 24 }}>
          {profile && (profile.weeklyStrengthTarget > 0 || profile.weeklyMilesTarget > 0) && (
            <View style={{ gap: 10 }}>
              {profile.weeklyStrengthTarget > 0 && (
                <View style={{ padding: 12, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Dumbbell size={12} color={RUST} /><Text style={{ fontSize: 12, fontWeight: "600", color: INK, fontFamily: MONO }}>Strength Sessions</Text></View>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: RUST, fontFamily: MONO }}>{strengthAll.filter((s) => weekDates.includes(s.date)).length} / {profile.weeklyStrengthTarget}</Text>
                  </View>
                  <View style={{ height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: CARD_LINE }}>
                    <View style={{ height: "100%", borderRadius: 3, backgroundColor: RUST, width: `${Math.min(100, (strengthAll.filter((s) => weekDates.includes(s.date)).length / profile.weeklyStrengthTarget) * 100)}%` }} />
                  </View>
                </View>
              )}
              {profile.weeklyMilesTarget > 0 && (
                <View style={{ padding: 12, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Footprints size={12} color={SLATE} /><Text style={{ fontSize: 12, fontWeight: "600", color: INK, fontFamily: MONO }}>Running Distance</Text></View>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: SLATE, fontFamily: MONO }}>{thisMiles.toFixed(1)} / {profile.weeklyMilesTarget} mi</Text>
                  </View>
                  <View style={{ height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: CARD_LINE }}>
                    <View style={{ height: "100%", borderRadius: 3, backgroundColor: SLATE, width: `${Math.min(100, (thisMiles / profile.weeklyMilesTarget) * 100)}%` }} />
                  </View>
                </View>
              )}
            </View>
          )}

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            <View style={{ flexBasis: "47%", flexGrow: 1 }}><StatCard icon={Dumbbell} label="Exercises Logged" value={strengthAll.filter((s) => weekDates.includes(s.date)).length} accent={RUST} sub="this week" /></View>
            <View style={{ flexBasis: "47%", flexGrow: 1 }}><StatCard icon={Footprints} label="Week Miles" value={thisMiles.toFixed(1)} accent={SLATE} sub={milesDelta !== null ? `${milesDelta >= 0 ? "+" : ""}${milesDelta}% vs last week` : "First week logged"} /></View>
            <View style={{ flexBasis: "47%", flexGrow: 1 }}><StatCard icon={Flame} label="Day Streak" value={streak} unit="days" accent={GOLD} sub={streak > 0 ? "Keep it going" : "Log today to start"} /></View>
            <View style={{ flexBasis: "47%", flexGrow: 1 }}><StatCard icon={Award} label="PRs This Week" value={prCount} accent={RUST_DIM} sub={prCount > 0 ? "Nice work" : "None yet"} /></View>
          </View>

          {recentPRs.length > 0 && (
            <View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <Award size={13} color={GOLD} />
                <Text style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO }}>Recent PRs</Text>
              </View>
              <View style={{ gap: 6 }}>
                {recentPRs.map((s) => (
                  <View key={s.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: `${GOLD}55` }}>
                    <Text style={{ fontSize: 14, fontWeight: "600", color: INK, fontFamily: SERIF }}>{s.exercise}</Text>
                    <Text style={{ fontSize: 14, fontWeight: "700", color: GOLD, fontFamily: MONO }}>{Math.max(...s.sets.map((x) => x.weight))} lb</Text>
                    <Text style={{ fontSize: 12, color: INK_FAINT, fontFamily: MONO }}>{fmtDate(s.date).split(",")[1]}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <Dumbbell size={13} color={INK_DIM} />
              <Text style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO }}>This Week, Day by Day</Text>
            </View>
            <View style={{ gap: 8 }}>
              {dayBreakdown.map((d) => (
                <View key={d.iso} style={{ padding: 12, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <Text style={{ fontSize: 14, fontWeight: "600", color: INK, fontFamily: SERIF }}>{d.dayLabel} · {fmtDate(d.iso).split(",")[1]}</Text>
                    <Text style={{ fontSize: 11, fontWeight: "600", color: INK_FAINT, fontFamily: MONO }}>{d.exerciseCount} {d.exerciseCount === 1 ? "exercise" : "exercises"}</Text>
                  </View>
                  {d.exerciseCount === 0 ? (
                    <Text style={{ fontSize: 12, color: INK_FAINT, fontFamily: MONO }}>Rest day</Text>
                  ) : (
                    <View style={{ gap: 4 }}>
                      {Object.entries(d.byMuscle).map(([mgId, exNames]) => {
                        const mg = MUSCLE_GROUPS.find((m) => m.id === mgId);
                        return (
                          <View key={mgId} style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                            <Text style={{ fontSize: 10, fontWeight: "700", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3, textTransform: "uppercase", color: mg?.color || INK_FAINT, backgroundColor: `${mg?.color || INK_FAINT}33`, fontFamily: MONO }}>{mg?.label || mgId}</Text>
                            <Text style={{ fontSize: 12, paddingTop: 2, color: INK_DIM, fontFamily: MONO, flex: 1 }}>{exNames.join(", ")}</Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              ))}
            </View>
          </View>

          <View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <Footprints size={13} color={INK_DIM} />
              <Text style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO }}>Running Distance This Week</Text>
            </View>
            <View style={{ backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, padding: 12, borderRadius: 4 }}>
              <BarChart
                data={runByDay.map((d) => ({ ...d, frontColor: SLATE }))}
                height={150}
                yAxisTextStyle={{ color: INK_FAINT, fontSize: 10 }}
                xAxisLabelTextStyle={{ color: INK_FAINT, fontSize: 9 }}
                yAxisColor={CARD_LINE}
                xAxisColor={CARD_LINE}
                rulesColor={CARD_LINE}
                noOfSections={3}
                barWidth={20}
                spacing={20}
                barBorderRadius={3}
                backgroundColor="transparent"
              />
            </View>
          </View>

          {exerciseNames.length > 0 && (
            <View>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <TrendingUp size={13} color={INK_DIM} />
                  <Text style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO }}>Exercise Trend</Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                {exerciseNames.map((n) => (
                  <Pressable key={n} onPress={() => setSelectedExercise(n)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: selectedExercise === n ? RUST : "transparent", borderWidth: 1.5, borderColor: selectedExercise === n ? RUST : CARD_LINE }}>
                    <Text style={{ fontSize: 11, fontWeight: "600", color: selectedExercise === n ? PAPER_HI : INK_DIM, fontFamily: MONO }}>{n}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, padding: 12, borderRadius: 4 }}>
                <LineChart
                  data={exerciseTrend}
                  height={150}
                  color={RUST}
                  thickness={2.5}
                  dataPointsColor={RUST}
                  yAxisTextStyle={{ color: INK_FAINT, fontSize: 10 }}
                  xAxisLabelTextStyle={{ color: INK_FAINT, fontSize: 9 }}
                  yAxisColor={CARD_LINE}
                  xAxisColor={CARD_LINE}
                  rulesColor={CARD_LINE}
                  noOfSections={3}
                  initialSpacing={12}
                  spacing={40}
                  backgroundColor="transparent"
                />
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
