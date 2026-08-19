import { useCallback, useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Dumbbell, Footprints, Utensils, TrendingUp, User, LogOut } from "lucide-react-native";
import { useAuth } from "@/state/AuthContext";
import * as api from "@/lib/api";
import { todayISO, startOfWeek, addDays } from "@/lib/domain";
import { WeekStrip } from "@/components/WeekStrip";
import { StrengthTab } from "./StrengthTab";
import { RunningTab } from "./RunningTab";
import { CaloriesTab } from "./CaloriesTab";
import { ProgressTab } from "./ProgressTab";
import { CoachButton, CoachChat } from "./CoachChat";
import { ensureWeeklyWeighInReminder } from "@/lib/notifications";
import { PAPER, PAPER_DIM, CARD_LINE, INK, INK_DIM, INK_FAINT, RUST, MONO, MONO_MED } from "@/theme";

type TabId = "strength" | "running" | "calories" | "progress";
const TABS: { id: TabId; label: string; icon: typeof Dumbbell }[] = [
  { id: "strength", label: "Strength", icon: Dumbbell },
  { id: "running", label: "Running", icon: Footprints },
  { id: "calories", label: "Calories", icon: Utensils },
  { id: "progress", label: "Progress", icon: TrendingUp },
];

export function MainApp() {
  const { user, profile, setProfile, logout } = useAuth();
  const [tab, setTab] = useState<TabId>("strength");
  const [selectedDay, setSelectedDay] = useState(todayISO());
  const [weekStart, setWeekStart] = useState(startOfWeek(todayISO()));
  const [strengthDays, setStrengthDays] = useState<Set<string>>(new Set());
  const [runDays, setRunDays] = useState<Set<string>>(new Set());
  const [calorieDays, setCalorieDays] = useState<Set<string>>(new Set());
  const [coachOpen, setCoachOpen] = useState(false);
  const [planRefreshKey, setPlanRefreshKey] = useState(0);

  const loadWeekDots = useCallback(async () => {
    try {
      const [s, r, c] = await Promise.all([api.listStrength(), api.listRuns(), api.listFoodLog()]);
      setStrengthDays(new Set(s.map((x) => x.date)));
      setRunDays(new Set(r.map((x) => x.date)));
      setCalorieDays(new Set(c.map((x) => x.date)));
    } catch {
      // non-fatal — the week strip dots are a nice-to-have
    }
  }, []);
  useEffect(() => { loadWeekDots(); }, [loadWeekDots, tab]);
  useEffect(() => { ensureWeeklyWeighInReminder(); }, []);

  if (!user) return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: PAPER }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1.5, borderBottomColor: CARD_LINE, backgroundColor: PAPER_DIM }}>
        <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 3, fontWeight: "600", color: RUST, fontFamily: MONO_MED }}>Training Log</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <User size={14} color={INK_DIM} />
            <Text style={{ fontSize: 14, fontWeight: "600", color: INK_DIM, fontFamily: MONO }}>{user.displayName}</Text>
          </View>
          <Pressable onPress={logout}><LogOut size={16} color={INK_FAINT} /></Pressable>
        </View>
      </View>

      <WeekStrip
        weekStart={weekStart} strengthDays={strengthDays} runDays={runDays} calorieDays={calorieDays}
        selectedDay={selectedDay} onSelectDay={setSelectedDay}
        onPrev={() => setWeekStart((w) => addDays(w, -7))} onNext={() => setWeekStart((w) => addDays(w, 7))}
      />

      <View style={{ flexDirection: "row", borderBottomWidth: 1.5, borderBottomColor: CARD_LINE, backgroundColor: PAPER }}>
        {TABS.map((t) => (
          <Pressable key={t.id} onPress={() => setTab(t.id)} style={{ flex: 1, alignItems: "center", gap: 4, paddingVertical: 10 }}>
            <t.icon size={16} color={tab === t.id ? RUST : INK_FAINT} />
            <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1, fontWeight: "600", color: tab === t.id ? RUST : INK_FAINT, fontFamily: MONO }}>{t.label}</Text>
            {tab === t.id && <View style={{ position: "absolute", bottom: 0, left: "25%", right: "25%", height: 2, borderRadius: 1, backgroundColor: RUST }} />}
          </Pressable>
        ))}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        {tab === "strength" && <StrengthTab selectedDay={selectedDay} weekStart={weekStart} profile={profile} />}
        {tab === "running" && <RunningTab selectedDay={selectedDay} weekStart={weekStart} profile={profile} />}
        {tab === "calories" && <CaloriesTab selectedDay={selectedDay} profile={profile} refreshKey={planRefreshKey} />}
        {tab === "progress" && <ProgressTab weekStart={weekStart} profile={profile} onProfileUpdate={setProfile} />}
      </ScrollView>

      <CoachButton onPress={() => setCoachOpen(true)} />
      <CoachChat open={coachOpen} onClose={() => setCoachOpen(false)} displayName={user.displayName} onPlanSaved={() => setPlanRefreshKey((k) => k + 1)} />
    </SafeAreaView>
  );
}
