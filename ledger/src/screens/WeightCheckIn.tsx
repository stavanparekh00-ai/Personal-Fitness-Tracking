import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { Scale, TrendingUp, Plus, X, Check, Trash2, Pencil } from "lucide-react-native";
import { LineChart } from "react-native-gifted-charts";
import * as api from "@/lib/api";
import { fmtDate, todayISO, uid } from "@/lib/domain";
import { Btn, Field, IconBtn, Input, LogCard, StatCard } from "@/components/primitives";
import type { WeightEntry } from "@/lib/types";
import { PAPER, PAPER_HI, CARD_LINE, INK, INK_DIM, INK_FAINT, RUST, RUST_DIM, SLATE, MOSS, MONO, MONO_MED, SERIF } from "@/theme";

export function WeightCheckIn() {
  const [entries, setEntries] = useState<WeightEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [weight, setWeight] = useState("");
  const [note, setNote] = useState("");
  const [checkInDate, setCheckInDate] = useState(todayISO());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const items = await api.listWeights();
      setEntries([...items].sort((a, b) => (a.date < b.date ? 1 : -1)));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const resetForm = () => { setWeight(""); setNote(""); setCheckInDate(todayISO()); setShowForm(false); setEditingId(null); };
  const startEdit = (e: WeightEntry) => { setEditingId(e.id); setWeight(String(e.weight)); setNote(e.note || ""); setCheckInDate(e.date); setShowForm(true); };

  const save = async () => {
    if (!weight) return;
    const payload = { date: checkInDate, weight: Number(weight), note: note.trim() };
    if (editingId) await api.updateWeight(editingId, payload);
    else await api.createWeight(payload);
    resetForm();
    load();
  };
  const remove = async (id: string) => { await api.deleteWeight(id); if (editingId === id) resetForm(); load(); };

  const chartData = useMemo(() => [...entries].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-12).map((e) => ({ value: e.weight, label: fmtDate(e.date).split(",")[1] })), [entries]);
  const latest = entries[0];
  const previous = entries[1];
  const delta = latest && previous ? +(latest.weight - previous.weight).toFixed(1) : null;

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Scale size={16} color={SLATE} />
          <Text style={{ fontSize: 18, fontWeight: "600", color: INK, fontFamily: SERIF }}>Weekly Weigh-In</Text>
        </View>
        <Btn variant={showForm ? "ghost" : "primary"} onPress={() => (showForm ? resetForm() : (setShowForm(true), setEditingId(null), setCheckInDate(todayISO())))}>
          {showForm ? <X size={15} color={INK} /> : <Plus size={15} color={PAPER} />}
          <Text style={{ color: showForm ? INK : PAPER, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> {showForm ? "Cancel" : "Check In"}</Text>
        </Btn>
      </View>

      {showForm && (
        <View style={{ padding: 16, gap: 16, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Field label="Date"><Input value={checkInDate} onChangeText={setCheckInDate} placeholder="YYYY-MM-DD" /></Field>
            <Field label="Weight" hint="lb"><Input value={weight} onChangeText={(t) => setWeight(t.replace(/[^0-9.]/g, ""))} placeholder="e.g. 172.4" keyboardType="decimal-pad" /></Field>
          </View>
          <Field label="Note" hint="optional"><Input value={note} onChangeText={setNote} placeholder="e.g. after long run, low sleep week" /></Field>
          <Btn onPress={save}><Check size={15} color={PAPER} /><Text style={{ color: PAPER, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> {editingId ? "Save Changes" : "Save Check-In"}</Text></Btn>
        </View>
      )}

      {latest && (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <StatCard icon={Scale} label="Latest Weight" value={latest.weight} unit="lb" accent={SLATE} sub={fmtDate(latest.date)} />
          <StatCard icon={TrendingUp} label="Change" value={delta !== null ? `${delta > 0 ? "+" : ""}${delta}` : "—"} unit={delta !== null ? "lb" : ""} accent={delta !== null && delta > 0 ? RUST : delta !== null && delta < 0 ? MOSS : INK_FAINT} sub={previous ? `vs ${fmtDate(previous.date)}` : "Need 2+ entries"} />
        </View>
      )}

      {chartData.length > 1 && (
        <View style={{ backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, padding: 12, borderRadius: 4 }}>
          <LineChart
            data={chartData}
            height={140}
            color={SLATE}
            thickness={2}
            dataPointsColor={SLATE}
            yAxisTextStyle={{ color: INK_FAINT, fontSize: 10 }}
            xAxisLabelTextStyle={{ color: INK_FAINT, fontSize: 9 }}
            yAxisColor={CARD_LINE}
            xAxisColor={CARD_LINE}
            rulesColor={CARD_LINE}
            noOfSections={3}
            initialSpacing={12}
            spacing={44}
            backgroundColor="transparent"
          />
        </View>
      )}

      <View style={{ gap: 8 }}>
        {loading ? <ActivityIndicator color={RUST} />
          : entries.length === 0 ? (
            <View style={{ paddingVertical: 32, alignItems: "center", borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, borderStyle: "dashed" }}>
              <Text style={{ fontSize: 14, color: INK_FAINT, fontFamily: MONO }}>No check-ins yet. Log your weight weekly to track trends.</Text>
            </View>
          ) : entries.map((e) => (
            <LogCard key={e.id} accent={SLATE}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                    <Text style={{ fontSize: 16, fontWeight: "600", color: INK, fontFamily: SERIF }}>{e.weight} lb</Text>
                    <Text style={{ fontSize: 12, color: INK_FAINT, fontFamily: MONO }}>{fmtDate(e.date)}</Text>
                  </View>
                  {e.note ? <Text style={{ fontSize: 12, marginTop: 4, color: INK_DIM, fontFamily: MONO }}>{e.note}</Text> : null}
                </View>
                <View style={{ flexDirection: "row", gap: 2 }}>
                  <IconBtn icon={Pencil} onPress={() => startEdit(e)} />
                  <IconBtn icon={Trash2} onPress={() => remove(e.id)} color={RUST_DIM} />
                </View>
              </View>
            </LogCard>
          ))}
      </View>
    </View>
  );
}
