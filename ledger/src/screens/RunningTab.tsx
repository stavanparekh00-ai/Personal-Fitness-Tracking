import { useCallback, useEffect, useState } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { Plus, X, Check, Mountain, HeartPulse, Trophy, Trash2, Pencil } from "lucide-react-native";
import * as api from "@/lib/api";
import { fmtDate, addDays, DAYS, RUN_TYPES, randomMotivation } from "@/lib/domain";
import { Btn, Chip, Field, IconBtn, Input, LogCard } from "@/components/primitives";
import type { Profile, RunEntry } from "@/lib/types";
import { PAPER_HI, CARD_LINE, INK, INK_DIM, INK_FAINT, RUST, SLATE, MOSS, GOLD, MONO, MONO_MED, SERIF } from "@/theme";

export function RunningTab({ selectedDay, weekStart, profile }: { selectedDay: string; weekStart: string; profile: Profile | null }) {
  const [runs, setRuns] = useState<RunEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [distance, setDistance] = useState("");
  const [hours, setHours] = useState("");
  const [mins, setMins] = useState("");
  const [secs, setSecs] = useState("");
  const [runType, setRunType] = useState("easy");
  const [elevation, setElevation] = useState("");
  const [avgHR, setAvgHR] = useState("");
  const [notes, setNotes] = useState("");
  const [banner, setBanner] = useState<{ text: string; celebratory: boolean } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const items = await api.listRuns();
      setRuns([...items].sort((a, b) => (a.date < b.date ? 1 : -1)));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const resetForm = () => {
    setDistance(""); setHours(""); setMins(""); setSecs(""); setElevation(""); setAvgHR(""); setNotes(""); setRunType("easy");
    setShowForm(false); setEditingId(null);
  };

  const startEdit = (r: RunEntry) => {
    setEditingId(r.id);
    setDistance(String(r.distance));
    const h = Math.floor(r.seconds / 3600);
    setHours(h === 0 ? "" : String(h));
    setMins(String(Math.floor((r.seconds % 3600) / 60)));
    setSecs(String(r.seconds % 60));
    setRunType(r.runType || "easy");
    setElevation(r.elevation ? String(r.elevation) : "");
    setAvgHR(r.avgHR ? String(r.avgHR) : "");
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

  const weekDates = weekStart ? DAYS.map((_, i) => addDays(weekStart, i)) : [];
  const milesTarget = profile?.weeklyMilesTarget ?? 0;

  const save = async () => {
    if (!distance || !totalSeconds) return;
    const payload = { date: selectedDay, distance: Number(distance), seconds: totalSeconds, runType, elevation: Number(elevation || 0), avgHR: Number(avgHR || 0), notes: notes.trim() };
    const milesBefore = runs.filter((r) => weekDates.includes(r.date)).reduce((s, r) => s + r.distance, 0);
    if (editingId) await api.updateRun(editingId, payload);
    else await api.createRun(payload);
    resetForm();
    const items = await api.listRuns();
    const sorted = [...items].sort((a, b) => (a.date < b.date ? 1 : -1));
    setRuns(sorted);
    setLoading(false);
    const milesAfter = sorted.filter((r) => weekDates.includes(r.date)).reduce((s, r) => s + r.distance, 0);
    if (milesTarget > 0 && milesBefore < milesTarget && milesAfter >= milesTarget) {
      setBanner({ text: "Weekly mileage goal hit — nice pacing this week!", celebratory: true });
    } else {
      setBanner({ text: randomMotivation(), celebratory: false });
    }
    setTimeout(() => setBanner(null), 3500);
  };
  const removeRun = async (id: string) => { await api.deleteRun(id); if (editingId === id) resetForm(); load(); };

  const fmtTime = (secTotal: number) => {
    const h = Math.floor(secTotal / 3600), m = Math.floor((secTotal % 3600) / 60), s = secTotal % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  };
  const fmtPace = (dist: number, secTotal: number) => {
    if (!dist) return "--";
    const paceSec = secTotal / dist;
    return `${Math.floor(paceSec / 60)}:${String(Math.round(paceSec % 60)).padStart(2, "0")}/mi`;
  };
  const typeInfo = (id: string) => RUN_TYPES.find((t) => t.id === id) || RUN_TYPES[0];
  const dayRuns = runs.filter((r) => r.date === selectedDay);
  const weekMiles = runs.filter((r) => weekDates.includes(r.date)).reduce((s, r) => s + r.distance, 0);

  return (
    <View style={{ gap: 16 }}>
      {milesTarget > 0 && (
        <View style={{ padding: 16, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, borderTopWidth: 3, borderTopColor: SLATE }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>This Week</Text>
            <Text style={{ fontSize: 14, fontWeight: "600", color: weekMiles >= milesTarget ? MOSS : SLATE, fontFamily: MONO }}>{weekMiles.toFixed(1)} / {milesTarget} mi</Text>
          </View>
          <View style={{ height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: CARD_LINE }}>
            <View style={{ height: "100%", borderRadius: 3, width: `${Math.min(100, (weekMiles / milesTarget) * 100)}%`, backgroundColor: weekMiles >= milesTarget ? MOSS : SLATE }} />
          </View>
        </View>
      )}
      {banner && (
        banner.celebratory ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 4, backgroundColor: `${GOLD}22`, borderWidth: 1.5, borderColor: GOLD }}>
            <Trophy size={17} color={GOLD} />
            <Text style={{ fontSize: 14, fontWeight: "600", color: GOLD, fontFamily: MONO }}>{banner.text}</Text>
          </View>
        ) : (
          <Text style={{ fontSize: 12, fontWeight: "600", color: MOSS, fontFamily: MONO, textAlign: "center" }}>{banner.text}</Text>
        )
      )}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 20, fontWeight: "600", color: INK, fontFamily: SERIF }}>{fmtDate(selectedDay)}</Text>
        <Btn variant={showForm ? "ghost" : "primary"} onPress={() => (showForm ? resetForm() : setShowForm(true))}>
          {showForm ? <X size={15} color={INK} /> : <Plus size={15} color={PAPER_HI} />}
          <Text style={{ color: showForm ? INK : PAPER_HI, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> {showForm ? "Cancel" : "Log Run"}</Text>
        </Btn>
      </View>

      {showForm && (
        <View style={{ padding: 16, gap: 16, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
          {editingId && <Text style={{ fontSize: 12, fontWeight: "600", color: INK_DIM, fontFamily: MONO }}>Editing entry — saving will update it in place.</Text>}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Run Type</Text>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>{RUN_TYPES.map((t) => <Chip key={t.id} active={runType === t.id} color={t.color} onPress={() => setRunType(t.id)}>{t.label}</Chip>)}</View>
          </View>
          <Field label="Distance (miles)"><Input value={distance} onChangeText={(t) => setDistance(t.replace(/[^0-9.]/g, ""))} placeholder="e.g. 5.2" keyboardType="decimal-pad" /></Field>
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Time</Text>
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
              <Input value={hours} onChangeText={(t) => setHours(t.replace(/\D/g, ""))} placeholder="hh" keyboardType="number-pad" style={{ width: 60 }} />
              <Text style={{ color: INK_FAINT }}>:</Text>
              <Input value={mins} onChangeText={(t) => setMins(t.replace(/\D/g, ""))} placeholder="mm" keyboardType="number-pad" style={{ width: 60 }} />
              <Text style={{ color: INK_FAINT }}>:</Text>
              <Input value={secs} onChangeText={(t) => setSecs(t.replace(/\D/g, ""))} placeholder="ss" keyboardType="number-pad" style={{ width: 60 }} />
              <Text style={{ fontSize: 13, fontWeight: "600", marginLeft: 8, color: RUST, fontFamily: MONO }}>{paceStr}</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Field label="Elevation" hint="ft"><Input value={elevation} onChangeText={(t) => setElevation(t.replace(/[^0-9]/g, ""))} placeholder="0" keyboardType="number-pad" /></Field>
            <Field label="Avg HR" hint="bpm"><Input value={avgHR} onChangeText={(t) => setAvgHR(t.replace(/[^0-9]/g, ""))} placeholder="—" keyboardType="number-pad" /></Field>
          </View>
          <Field label="Notes" hint="optional"><Input value={notes} onChangeText={setNotes} placeholder="e.g. humid, felt strong" /></Field>
          <Btn onPress={save}>
            <Check size={15} color={PAPER_HI} />
            <Text style={{ color: PAPER_HI, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> {editingId ? "Save Changes" : "Save Run"}</Text>
          </Btn>
        </View>
      )}

      <View style={{ gap: 10 }}>
        {loading ? <ActivityIndicator color={RUST} />
          : dayRuns.length === 0 ? (
            <View style={{ paddingVertical: 32, alignItems: "center", borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, borderStyle: "dashed" }}>
              <Text style={{ fontSize: 14, color: INK_FAINT, fontFamily: MONO }}>No runs logged for this day yet.</Text>
            </View>
          ) : dayRuns.map((r) => {
            const ti = typeInfo(r.runType);
            return (
              <LogCard key={r.id} accent={ti.color}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <Text style={{ fontSize: 10, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 3, textTransform: "uppercase", letterSpacing: 1, color: ti.color, backgroundColor: `${ti.color}22`, fontFamily: MONO }}>{ti.label}</Text>
                  <View style={{ flexDirection: "row", gap: 2 }}>
                    <IconBtn icon={Pencil} onPress={() => startEdit(r)} />
                    <IconBtn icon={Trash2} onPress={() => removeRun(r.id)} color={INK_FAINT} />
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 12, marginBottom: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: 1, fontWeight: "600", color: INK_FAINT, fontFamily: MONO }}>Distance</Text>
                    <Text style={{ fontWeight: "600", fontSize: 18, color: INK, fontFamily: SERIF }}>{r.distance}<Text style={{ fontSize: 12, fontWeight: "600", color: INK_DIM, fontFamily: MONO }}> mi</Text></Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: 1, fontWeight: "600", color: INK_FAINT, fontFamily: MONO }}>Time</Text>
                    <Text style={{ fontWeight: "600", fontSize: 18, color: INK, fontFamily: SERIF }}>{fmtTime(r.seconds)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: 1, fontWeight: "600", color: INK_FAINT, fontFamily: MONO }}>Pace</Text>
                    <Text style={{ fontWeight: "600", fontSize: 18, color: SLATE, fontFamily: SERIF }}>{fmtPace(r.distance, r.seconds)}</Text>
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 12, flexWrap: "wrap" }}>
                  {r.elevation > 0 && <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Mountain size={12} color={INK_DIM} /><Text style={{ fontSize: 12, color: INK_DIM, fontFamily: MONO }}>{r.elevation} ft</Text></View>}
                  {r.avgHR > 0 && <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><HeartPulse size={12} color={INK_DIM} /><Text style={{ fontSize: 12, color: INK_DIM, fontFamily: MONO }}>{r.avgHR} bpm</Text></View>}
                </View>
                {r.notes ? <Text style={{ fontSize: 12, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: CARD_LINE, color: INK_DIM, fontFamily: MONO }}>{r.notes}</Text> : null}
              </LogCard>
            );
          })}
      </View>
    </View>
  );
}
