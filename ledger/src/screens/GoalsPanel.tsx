import { useState } from "react";
import { View, Text } from "react-native";
import { Target, Pencil, X, Check, Flame, Scale, Dumbbell, Footprints } from "lucide-react-native";
import * as api from "@/lib/api";
import { ACTIVITY_LEVELS, calculateTargets, cmToIn, inToCm, lbToKg, type ActivityLevelId } from "@/lib/domain";
import { Btn, Chip, Field, Input, StatCard } from "@/components/primitives";
import type { Profile } from "@/lib/types";
import { PAPER, PAPER_HI, CARD_LINE, INK, INK_DIM, INK_FAINT, RUST, SLATE, GOLD, RUST_DIM, MOSS, MONO, MONO_MED, SERIF } from "@/theme";

export function GoalsPanel({ profile, onProfileUpdate }: { profile: Profile | null; onProfileUpdate: (p: Profile) => void }) {
  const [editing, setEditing] = useState(false);
  const [sex, setSex] = useState<"male" | "female">(profile?.sex || "male");
  const [age, setAge] = useState(String(profile?.age || ""));
  const [heightFt, setHeightFt] = useState(profile ? String(Math.floor(cmToIn(profile.heightCm) / 12)) : "");
  const [heightIn, setHeightIn] = useState(profile ? String(Math.round(cmToIn(profile.heightCm) % 12)) : "");
  const [weight, setWeight] = useState(String(profile?.weightLb || ""));
  const [goalWeight, setGoalWeight] = useState(String(profile?.goalWeightLb || ""));
  const [activityLevel, setActivityLevel] = useState<ActivityLevelId>((profile?.activityLevel as ActivityLevelId) || "moderate");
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
    const updated: Profile = {
      sex, age: Number(age || 0), heightCm, weightLb: Number(weight || 0), goalWeightLb: Number(goalWeight || weight || 0),
      activityLevel,
      weeklyStrengthTarget: Number(weeklyStrengthTarget || 0),
      weeklyMilesTarget: Number(weeklyMilesTarget || 0),
      calorieTarget: Number(calorieTarget || 0),
      proteinTarget: Number(proteinTarget || 0),
      fiberTarget: Number(fiberTarget || 0),
    };
    try {
      const saved = await api.saveProfile(updated);
      onProfileUpdate(saved);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <View style={{ gap: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Target size={16} color={RUST} />
            <Text style={{ fontSize: 18, fontWeight: "600", color: INK, fontFamily: SERIF }}>Your Goals</Text>
          </View>
          <Btn onPress={() => setEditing(true)}><Pencil size={14} color={PAPER} /><Text style={{ color: PAPER, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> Edit</Text></Btn>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          <View style={{ flexBasis: "47%", flexGrow: 1 }}><StatCard icon={Flame} label="Daily Calories" value={profile?.calorieTarget || "—"} accent={RUST} /></View>
          <View style={{ flexBasis: "47%", flexGrow: 1 }}><StatCard icon={Scale} label="Goal Weight" value={profile?.goalWeightLb || "—"} unit="lb" accent={SLATE} /></View>
          <View style={{ flexBasis: "47%", flexGrow: 1 }}><StatCard icon={Dumbbell} label="Strength Target" value={profile?.weeklyStrengthTarget ?? "—"} unit="/wk" accent={GOLD} /></View>
          <View style={{ flexBasis: "47%", flexGrow: 1 }}><StatCard icon={Footprints} label="Running Target" value={profile?.weeklyMilesTarget ?? "—"} unit="mi/wk" accent={RUST_DIM} /></View>
        </View>
        <View style={{ padding: 16, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
          <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", marginBottom: 8, color: INK_DIM, fontFamily: MONO_MED }}>Daily Macros</Text>
          <View style={{ flexDirection: "row", gap: 20 }}>
            <View><Text style={{ fontSize: 18, fontWeight: "600", color: RUST, fontFamily: SERIF }}>{profile?.proteinTarget || "—"}g</Text><Text style={{ fontSize: 10, color: INK_FAINT, fontFamily: MONO }}>Protein</Text></View>
            <View><Text style={{ fontSize: 18, fontWeight: "600", color: MOSS, fontFamily: SERIF }}>{profile?.fiberTarget || "—"}g</Text><Text style={{ fontSize: 10, color: INK_FAINT, fontFamily: MONO }}>Fiber</Text></View>
          </View>
        </View>
        {profile?.onboardingSkipped && <Text style={{ fontSize: 12, color: INK_FAINT, fontFamily: MONO }}>These are default placeholder targets — hit Edit to personalize them.</Text>}
      </View>
    );
  }

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 18, fontWeight: "600", color: INK, fontFamily: SERIF }}>Edit Goals</Text>
        <Btn variant="ghost" onPress={() => setEditing(false)}><X size={14} color={INK} /><Text style={{ color: INK, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> Cancel</Text></Btn>
      </View>

      <View style={{ padding: 16, gap: 16, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Sex</Text>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <Chip active={sex === "male"} color={RUST} onPress={() => setSex("male")}>Male</Chip>
            <Chip active={sex === "female"} color={RUST} onPress={() => setSex("female")}>Female</Chip>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Field label="Age"><Input value={age} onChangeText={(t) => setAge(t.replace(/\D/g, ""))} keyboardType="number-pad" /></Field>
          <Field label="Weight" hint="lb"><Input value={weight} onChangeText={(t) => setWeight(t.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" /></Field>
        </View>
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Height</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Input value={heightFt} onChangeText={(t) => setHeightFt(t.replace(/\D/g, ""))} placeholder="ft" keyboardType="number-pad" style={{ flex: 1 }} />
            <Input value={heightIn} onChangeText={(t) => setHeightIn(t.replace(/\D/g, ""))} placeholder="in" keyboardType="number-pad" style={{ flex: 1 }} />
          </View>
        </View>
        <Field label="Goal Weight" hint="lb"><Input value={goalWeight} onChangeText={(t) => setGoalWeight(t.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" /></Field>
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Activity Level</Text>
          <View style={{ gap: 6 }}>
            {ACTIVITY_LEVELS.map((a) => (
              <Btn key={a.id} variant={activityLevel === a.id ? "primary" : "ghost"} onPress={() => setActivityLevel(a.id)}>
                <Text style={{ fontSize: 14, fontWeight: "600", color: activityLevel === a.id ? PAPER : INK, fontFamily: SERIF }}>{a.label}</Text>
              </Btn>
            ))}
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Field label="Strength" hint="sessions/wk"><Input value={weeklyStrengthTarget} onChangeText={(t) => setWeeklyStrengthTarget(t.replace(/\D/g, ""))} keyboardType="number-pad" /></Field>
          <Field label="Running" hint="mi/wk"><Input value={weeklyMilesTarget} onChangeText={(t) => setWeeklyMilesTarget(t.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" /></Field>
        </View>

        <View style={{ borderTopWidth: 1.5, borderTopColor: CARD_LINE, paddingTop: 16, gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Nutrition Targets</Text>
            <Btn variant="text" onPress={recalculate}><Text style={{ fontSize: 12, fontWeight: "600", color: RUST, fontFamily: MONO }}>Recalculate</Text></Btn>
          </View>
          <Field label="Daily Calories"><Input value={calorieTarget} onChangeText={(t) => setCalorieTarget(t.replace(/\D/g, ""))} keyboardType="number-pad" /></Field>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Field label="Protein" hint="g"><Input value={proteinTarget} onChangeText={(t) => setProteinTarget(t.replace(/\D/g, ""))} keyboardType="number-pad" /></Field>
            <Field label="Fiber" hint="g"><Input value={fiberTarget} onChangeText={(t) => setFiberTarget(t.replace(/\D/g, ""))} keyboardType="number-pad" /></Field>
          </View>
        </View>

        <Btn onPress={save} disabled={saving}><Check size={15} color={PAPER} /><Text style={{ color: PAPER, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> {saving ? "Saving..." : "Save Goals"}</Text></Btn>
      </View>
    </View>
  );
}
