import { useMemo, useState } from "react";
import { View, Text, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { Check } from "lucide-react-native";
import { useAuth } from "@/state/AuthContext";
import * as api from "@/lib/api";
import { ACTIVITY_LEVELS, calculateTargets, kgToLb, type ActivityLevelId } from "@/lib/domain";
import { Btn, Chip, Field, HeightInput, Input, WeightInput } from "@/components/primitives";
import type { Profile } from "@/lib/types";
import { PAPER, PAPER_HI, CARD_LINE, INK, INK_DIM, INK_FAINT, RUST, MONO, MONO_MED, SERIF } from "@/theme";

const STEPS = ["About You", "Goals & Targets", "Your Targets"];

export function Onboarding({ displayName }: { displayName: string }) {
  const { setProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [sex, setSex] = useState<"male" | "female">("male");
  const [age, setAge] = useState("");
  const [heightUnit, setHeightUnit] = useState<"ft/in" | "cm">("ft/in");
  const [heightCm, setHeightCm] = useState<number | null>(null);
  const [weightUnit, setWeightUnit] = useState<"lb" | "kg">("lb");
  const [weightKg, setWeightKg] = useState<number | null>(null);
  const [goalWeightKg, setGoalWeightKg] = useState<number | null>(null);
  const [activityLevel, setActivityLevel] = useState<ActivityLevelId>("moderate");
  const [weeklyStrengthTarget, setWeeklyStrengthTarget] = useState("3");
  const [weeklyMilesTarget, setWeeklyMilesTarget] = useState("10");
  const [saving, setSaving] = useState(false);

  const canCalculate = Boolean(age && heightCm && heightCm > 0 && weightKg);
  const effectiveGoalKg = goalWeightKg ?? weightKg;
  const targets = useMemo(() => {
    if (!canCalculate || !heightCm || !weightKg) return null;
    return calculateTargets({ sex, age: Number(age), heightCm, weightKg, goalWeightKg: effectiveGoalKg, activityLevel });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sex, age, heightCm, weightKg, effectiveGoalKg, activityLevel]);

  const [calorieOverride, setCalorieOverride] = useState<number | null>(null);
  const [proteinOverride, setProteinOverride] = useState<number | null>(null);
  const [fiberOverride, setFiberOverride] = useState<number | null>(null);

  const finish = async () => {
    setSaving(true);
    const profile: Profile = {
      sex, age: Number(age), heightCm: heightCm ?? 175, weightLb: Math.round(kgToLb(weightKg || 0)),
      goalWeightLb: Math.round(kgToLb(effectiveGoalKg || weightKg || 0)),
      activityLevel,
      weeklyStrengthTarget: Number(weeklyStrengthTarget || 0),
      weeklyMilesTarget: Number(weeklyMilesTarget || 0),
      calorieTarget: calorieOverride ?? targets?.calorieTarget ?? 2200,
      proteinTarget: proteinOverride ?? targets?.proteinTarget ?? 150,
      fiberTarget: fiberOverride ?? targets?.fiberTarget ?? 30,
    };
    try {
      const saved = await api.saveProfile(profile);
      setProfile(saved);
    } finally {
      setSaving(false);
    }
  };

  const skip = async () => {
    setSaving(true);
    const profile: Profile = {
      sex: "male", age: 30, heightCm: 175, weightLb: 170, goalWeightLb: 170, activityLevel: "moderate",
      weeklyStrengthTarget: 3, weeklyMilesTarget: 10,
      calorieTarget: 2200, proteinTarget: 150, fiberTarget: 30, onboardingSkipped: true,
    };
    try {
      const saved = await api.saveProfile(profile);
      setProfile(saved);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: PAPER }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24 }} keyboardShouldPersistTaps="handled">
      <View style={{ marginBottom: 24, alignItems: "center" }}>
        <Text style={{ fontSize: 22, fontWeight: "600", color: INK, fontFamily: SERIF }}>Welcome, {displayName.split(" ")[0]}</Text>
        <Text style={{ fontSize: 13, marginTop: 6, color: INK_DIM, fontFamily: MONO }}>A few quick details to set your targets</Text>
      </View>

      <View style={{ flexDirection: "row", gap: 4, marginBottom: 20 }}>
        {STEPS.map((_, i) => (
          <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? RUST : CARD_LINE }} />
        ))}
      </View>

      <View style={{ padding: 18, borderRadius: 6, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, gap: 16 }}>
        <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: RUST, fontFamily: MONO_MED }}>{STEPS[step]}</Text>

        {step === 0 && (
          <>
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Sex</Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                <Chip active={sex === "male"} color={RUST} onPress={() => setSex("male")}>Male</Chip>
                <Chip active={sex === "female"} color={RUST} onPress={() => setSex("female")}>Female</Chip>
              </View>
            </View>
            <Field label="Age"><Input value={age} onChangeText={(t) => setAge(t.replace(/\D/g, ""))} placeholder="e.g. 27" keyboardType="number-pad" /></Field>
            <HeightInput valueCm={heightCm} onChangeCm={setHeightCm} unit={heightUnit} onUnitChange={setHeightUnit} />
            <WeightInput label="Current Weight" valueKg={weightKg} onChangeKg={setWeightKg} unit={weightUnit} onUnitChange={setWeightUnit} />
          </>
        )}

        {step === 1 && (
          <>
            <WeightInput label="Goal Weight" hint="leave blank to maintain" valueKg={goalWeightKg} onChangeKg={setGoalWeightKg} unit={weightUnit} onUnitChange={setWeightUnit} />
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Activity Level</Text>
              <View style={{ gap: 6 }}>
                {ACTIVITY_LEVELS.map((a) => (
                  <Btn key={a.id} variant={activityLevel === a.id ? "primary" : "ghost"} onPress={() => setActivityLevel(a.id)}>
                    <View>
                      <Text style={{ fontSize: 14, fontWeight: "600", color: activityLevel === a.id ? PAPER : INK, fontFamily: SERIF, textAlign: "left" }}>{a.label}</Text>
                      <Text style={{ fontSize: 11, color: activityLevel === a.id ? PAPER : INK_DIM, fontFamily: MONO }}>{a.desc}</Text>
                    </View>
                  </Btn>
                ))}
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Field label="Strength" hint="sessions/wk"><Input value={weeklyStrengthTarget} onChangeText={(t) => setWeeklyStrengthTarget(t.replace(/\D/g, ""))} placeholder="e.g. 3" keyboardType="number-pad" /></Field>
              <Field label="Running" hint="mi/wk"><Input value={weeklyMilesTarget} onChangeText={(t) => setWeeklyMilesTarget(t.replace(/[^0-9.]/g, ""))} placeholder="e.g. 10" keyboardType="decimal-pad" /></Field>
            </View>
            <Text style={{ fontSize: 12, color: INK_FAINT, fontFamily: MONO }}>These become your weekly goals on the Progress tab — you can change them anytime.</Text>
          </>
        )}

        {step === 2 && (
          <>
            {targets ? (
              <>
                <Text style={{ fontSize: 12, color: INK_DIM, fontFamily: MONO }}>
                  Estimated using the Mifflin-St Jeor formula{goalWeightKg != null && goalWeightKg !== weightKg ? ", adjusted for your goal weight" : ""}. Adjust any of these if you'd rather set your own.
                </Text>
                <Field label="Daily Calorie Target"><Input value={String(calorieOverride ?? targets.calorieTarget)} onChangeText={(t) => setCalorieOverride(Number(t.replace(/\D/g, "")) || 0)} keyboardType="number-pad" /></Field>
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <Field label="Protein" hint="g"><Input value={String(proteinOverride ?? targets.proteinTarget)} onChangeText={(t) => setProteinOverride(Number(t.replace(/\D/g, "")) || 0)} keyboardType="number-pad" /></Field>
                  <Field label="Fiber" hint="g"><Input value={String(fiberOverride ?? targets.fiberTarget)} onChangeText={(t) => setFiberOverride(Number(t.replace(/\D/g, "")) || 0)} keyboardType="number-pad" /></Field>
                </View>
                <Text style={{ fontSize: 11, color: INK_FAINT, fontFamily: MONO }}>Estimated maintenance (TDEE): {targets.tdee} cal/day</Text>
              </>
            ) : (
              <Text style={{ fontSize: 14, color: INK_DIM, fontFamily: MONO }}>Missing some details from step 1 — using reasonable defaults instead. You can edit targets anytime later.</Text>
            )}
          </>
        )}

        <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
          {step > 0 && <Btn variant="ghost" onPress={() => setStep((s) => s - 1)}>Back</Btn>}
          {step < 2 ? (
            <Btn onPress={() => setStep((s) => s + 1)} style={{ flex: 1 }}>Continue</Btn>
          ) : (
            <Btn onPress={finish} disabled={saving} style={{ flex: 1 }}>
              <Check size={15} color={PAPER} />
              <Text style={{ color: PAPER, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> {saving ? "Saving..." : "Start Tracking"}</Text>
            </Btn>
          )}
        </View>
      </View>

      <Btn variant="text" onPress={skip} disabled={saving} style={{ marginTop: 16, alignSelf: "center" }}>
        <Text style={{ fontSize: 12, fontWeight: "600", color: INK_FAINT, fontFamily: MONO }}>Skip for now, use defaults</Text>
      </Btn>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
