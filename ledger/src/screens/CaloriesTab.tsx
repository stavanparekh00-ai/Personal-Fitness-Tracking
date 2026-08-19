import { useCallback, useEffect, useState } from "react";
import { View, Text, ActivityIndicator, ScrollView, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import { Plus, X, Check, Flame, ClipboardList, Trash2, Pencil } from "lucide-react-native";
import * as api from "@/lib/api";
import { fmtDate, MEALS, SERVING_UNITS, uid } from "@/lib/domain";
import { Btn, Chip, Field, IconBtn, Input, MacroRing, UnitSwitch } from "@/components/primitives";
import type { Profile, SharedFood, FoodLogEntry, DietPlan, DietPlanItem } from "@/lib/types";
import { PAPER, PAPER_HI, PAPER_DIM, CARD_LINE, INK, INK_DIM, INK_FAINT, RUST, RUST_DIM, MOSS, MONO, MONO_MED, SERIF } from "@/theme";

function EditFoodLogRow({ entry, showServing = false, onSave, onCancel }: {
  entry: Partial<SharedFood & FoodLogEntry>; showServing?: boolean;
  onSave: (updates: Record<string, unknown>) => void; onCancel: () => void;
}) {
  const [name, setName] = useState(entry.name ?? "");
  const [cal, setCal] = useState(String(entry.calories ?? 0));
  const [protein, setProtein] = useState(String(entry.protein ?? 0));
  const [fiber, setFiber] = useState(String(entry.fiber ?? 0));
  const [servingAmount, setServingAmount] = useState(String(entry.servingAmount ?? 100));
  const [servingUnit, setServingUnit] = useState<(typeof SERVING_UNITS)[number]>((entry.servingUnit as any) ?? "g");
  return (
    <View style={{ padding: 12, gap: 10, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: `${RUST}88` }}>
      <Input value={name} onChangeText={setName} placeholder="Name" />
      {showServing && (
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Macros are for this amount</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Input value={servingAmount} onChangeText={(t) => setServingAmount(t.replace(/[^0-9.]/g, ""))} placeholder="100" keyboardType="decimal-pad" style={{ flex: 1 }} />
            <UnitSwitch options={SERVING_UNITS as unknown as string[]} value={servingUnit} onChange={(v) => setServingUnit(v as any)} />
          </View>
        </View>
      )}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Input value={cal} onChangeText={(t) => setCal(t.replace(/[^0-9.]/g, ""))} placeholder="cal" keyboardType="decimal-pad" style={{ flex: 1 }} />
        <Input value={protein} onChangeText={(t) => setProtein(t.replace(/[^0-9.]/g, ""))} placeholder="protein" keyboardType="decimal-pad" style={{ flex: 1 }} />
        <Input value={fiber} onChangeText={(t) => setFiber(t.replace(/[^0-9.]/g, ""))} placeholder="fiber" keyboardType="decimal-pad" style={{ flex: 1 }} />
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn onPress={() => onSave({ name: name.trim() || entry.name, calories: Number(cal || 0), protein: Number(protein || 0), fiber: Number(fiber || 0), ...(showServing ? { servingAmount: Number(servingAmount || 100), servingUnit } : {}) })}>
          <Check size={13} color={PAPER} /><Text style={{ color: PAPER, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> Save</Text>
        </Btn>
        <Btn variant="ghost" onPress={onCancel}>Cancel</Btn>
      </View>
    </View>
  );
}

function LogAmountSheet({ food, onConfirm, onCancel }: { food: SharedFood; onConfirm: (amt: number) => void; onCancel: () => void }) {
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
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 50 }}>
      <Pressable onPress={onCancel} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(23,21,17,0.6)" }} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, justifyContent: "flex-end" }} pointerEvents="box-none">
        <View style={{ backgroundColor: PAPER, borderWidth: 1.5, borderColor: CARD_LINE, borderTopLeftRadius: 10, borderTopRightRadius: 10, padding: 20, gap: 16 }}>
          <View>
            <Text style={{ fontSize: 15, fontWeight: "600", color: INK, fontFamily: SERIF }}>{food.name}</Text>
            <Text style={{ fontSize: 12, color: INK_DIM, fontFamily: MONO }}>Macros listed for {refAmount}{unit}</Text>
          </View>
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>How much did you have?</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Input value={amount} onChangeText={(t) => setAmount(t.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" autoFocus style={{ flex: 1 }} />
              <Text style={{ fontSize: 14, fontWeight: "600", color: INK_DIM, fontFamily: MONO }}>{unit}</Text>
            </View>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
              {quickAmounts.map((qa) => (
                <Chip key={qa} active={Number(amount) === qa} color={RUST} onPress={() => setAmount(String(qa))}>{qa}{unit}</Chip>
              ))}
            </View>
          </View>
          <View style={{ padding: 12, borderRadius: 4, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
            <View>
              <Text style={{ fontSize: 18, fontWeight: "600", color: INK, fontFamily: SERIF }}>{scaled.calories} cal</Text>
              <Text style={{ fontSize: 12, color: INK_DIM, fontFamily: MONO }}>{scaled.protein}p · {scaled.fiber}fib</Text>
            </View>
            <Flame size={20} color={RUST} />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Btn onPress={() => onConfirm(Number(amount) || 0)} disabled={!amount} style={{ flex: 1 }}>
              <Check size={15} color={PAPER} /><Text style={{ color: PAPER, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> Log It</Text>
            </Btn>
            <Btn variant="ghost" onPress={onCancel}>Cancel</Btn>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

export function CaloriesTab({ selectedDay, profile, refreshKey }: { selectedDay: string; profile: Profile | null; refreshKey: number }) {
  const [foods, setFoods] = useState<SharedFood[]>([]);
  const [logEntries, setLogEntries] = useState<FoodLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddFood, setShowAddFood] = useState(false);
  const [search, setSearch] = useState("");
  const [pendingMeal, setPendingMeal] = useState("snack");
  const [foodName, setFoodName] = useState("");
  const [cal, setCal] = useState("");
  const [protein, setProtein] = useState("");
  const [fiber, setFiber] = useState("");
  const [servingAmount, setServingAmount] = useState("100");
  const [servingUnit, setServingUnit] = useState<(typeof SERVING_UNITS)[number]>("g");
  const [dietPlan, setDietPlan] = useState<DietPlan | null>(null);
  const [planDayIdx, setPlanDayIdx] = useState(0);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingFoodId, setEditingFoodId] = useState<string | null>(null);
  const [loggingFood, setLoggingFood] = useState<SharedFood | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [foodItems, logItems, plan] = await Promise.all([api.listFoods(), api.listFoodLog(), api.getDietPlan()]);
      setFoods([...foodItems].sort((a, b) => a.name.localeCompare(b.name)));
      setLogEntries(logItems);
      setDietPlan(plan);
      setPlanDayIdx(0);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load, refreshKey]);

  const saveFood = async () => {
    if (!foodName.trim() || !cal) return;
    await api.createFood({ name: foodName.trim(), calories: Number(cal), protein: Number(protein || 0), fiber: Number(fiber || 0), servingAmount: Number(servingAmount || 100), servingUnit });
    setFoodName(""); setCal(""); setProtein(""); setFiber(""); setServingAmount("100"); setServingUnit("g");
    setShowAddFood(false);
    load();
  };

  const confirmLogAmount = async (food: SharedFood, actualAmount: number) => {
    const ref = food.servingAmount || 100;
    const scale = ref > 0 ? actualAmount / ref : 1;
    await api.createFoodLogEntry({
      date: selectedDay, foodId: food.id, name: food.name,
      calories: Math.round(food.calories * scale), protein: Math.round(food.protein * scale * 10) / 10,
      fiber: Math.round((food.fiber || 0) * scale * 10) / 10,
      loggedAmount: actualAmount, loggedUnit: food.servingUnit || "g",
      meal: pendingMeal as FoodLogEntry["meal"],
    });
    setLoggingFood(null);
    load();
  };

  const removeEntry = async (id: string) => { await api.deleteFoodLogEntry(id); load(); };
  const saveEditedEntry = async (entry: FoodLogEntry, updates: Record<string, unknown>) => { await api.updateFoodLogEntry(entry.id, updates); setEditingEntryId(null); load(); };
  const logPlanItem = async (item: DietPlanItem, meal: string) => {
    await api.createFoodLogEntry({ date: selectedDay, foodId: null, name: item.name, calories: item.calories, protein: item.protein, fiber: item.fiber || 0, meal: meal as FoodLogEntry["meal"] });
    load();
  };
  const clearPlan = async () => { await api.clearDietPlan(); load(); };
  const saveEditedFood = async (food: SharedFood, updates: Record<string, unknown>) => { await api.updateFood(food.id, updates); setEditingFoodId(null); load(); };
  const removeFood = async (id: string) => { await api.deleteFood(id); load(); };

  const dayEntries = logEntries.filter((e) => e.date === selectedDay);
  const totals = dayEntries.reduce((acc, e) => ({ calories: acc.calories + e.calories, protein: acc.protein + e.protein, fiber: acc.fiber + (e.fiber || 0) }), { calories: 0, protein: 0, fiber: 0 });
  const filteredFoods = foods.filter((f) => f.name.toLowerCase().includes(search.toLowerCase()));
  const GOALS = { calories: profile?.calorieTarget || 2200, protein: profile?.proteinTarget || 150, fiber: profile?.fiberTarget || 30 };

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 20, fontWeight: "600", color: INK, fontFamily: SERIF }}>{fmtDate(selectedDay)}</Text>
        <Btn variant={showAddFood ? "ghost" : "primary"} onPress={() => setShowAddFood((v) => !v)}>
          {showAddFood ? <X size={15} color={INK} /> : <Plus size={15} color={PAPER} />}
          <Text style={{ color: showAddFood ? INK : PAPER, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> {showAddFood ? "Cancel" : "Add Food"}</Text>
        </Btn>
      </View>

      <View style={{ padding: 20, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, borderTopWidth: 3, borderTopColor: RUST }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
              <Flame size={12} color={RUST} />
              <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Calories Today</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
              <Text style={{ fontSize: 30, fontWeight: "600", color: INK, fontFamily: SERIF }}>{totals.calories}</Text>
              <Text style={{ fontSize: 13, fontWeight: "600", color: INK_FAINT, fontFamily: MONO }}>/ {GOALS.calories}</Text>
            </View>
            <Text style={{ fontSize: 11, marginTop: 4, color: totals.calories > GOALS.calories ? RUST : INK_DIM, fontFamily: MONO }}>
              {totals.calories > GOALS.calories ? `${totals.calories - GOALS.calories} over` : `${GOALS.calories - totals.calories} remaining`}
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <MacroRing label="Protein" value={totals.protein} goal={GOALS.protein} color={RUST} />
            <MacroRing label="Fiber" value={totals.fiber} goal={GOALS.fiber} color={MOSS} />
          </View>
        </View>
      </View>

      {dietPlan && dietPlan.days?.length > 0 && (
        <View style={{ borderRadius: 4, overflow: "hidden", backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: `${MOSS}88` }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1.5, borderBottomColor: CARD_LINE, backgroundColor: `${MOSS}10` }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <ClipboardList size={14} color={MOSS} />
              <Text style={{ fontSize: 14, fontWeight: "600", color: INK, fontFamily: MONO }}>Your Diet Plan</Text>
            </View>
            <Btn variant="text" onPress={clearPlan}><Text style={{ fontSize: 11, fontWeight: "600", color: INK_FAINT, fontFamily: MONO }}>Clear</Text></Btn>
          </View>
          {dietPlan.days.length > 1 && (
            <View style={{ flexDirection: "row", gap: 6, paddingHorizontal: 16, paddingTop: 12 }}>
              {dietPlan.days.map((d, i) => <Chip key={i} active={planDayIdx === i} color={MOSS} onPress={() => setPlanDayIdx(i)}>{d.label}</Chip>)}
            </View>
          )}
          <View style={{ padding: 16, gap: 12 }}>
            {(dietPlan.days[planDayIdx]?.meals || []).map((mealBlock, mi) => (
              <View key={mi}>
                <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1, fontWeight: "600", marginBottom: 6, color: INK_FAINT, fontFamily: MONO }}>{MEALS.find((m) => m.id === mealBlock.meal)?.label || mealBlock.meal}</Text>
                <View style={{ gap: 6 }}>
                  {mealBlock.items.map((item, ii) => (
                    <Pressable key={ii} onPress={() => logPlanItem(item, mealBlock.meal)} style={{ padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 3, backgroundColor: PAPER_DIM, borderWidth: 1, borderColor: CARD_LINE }}>
                      <View>
                        <Text style={{ fontWeight: "600", fontSize: 14, color: INK, fontFamily: SERIF }}>{item.name}</Text>
                        <Text style={{ fontSize: 12, color: INK_DIM, fontFamily: MONO }}>{item.calories} cal · {item.protein}p · {item.fiber || 0}fib</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: `${MOSS}22` }}>
                        <Plus size={11} color={MOSS} /><Text style={{ fontSize: 10, fontWeight: "700", color: MOSS, fontFamily: MONO }}>Log</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      {showAddFood && (
        <View style={{ padding: 16, gap: 16, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
          <Text style={{ fontSize: 12, color: INK_DIM, fontFamily: MONO }}>Adding to the shared family food list — everyone can log it, at any amount.</Text>
          <Field label="Food name"><Input value={foodName} onChangeText={setFoodName} placeholder="e.g. Avocado, White Bread, Milk" /></Field>
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>Macros are for this amount</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Input value={servingAmount} onChangeText={(t) => setServingAmount(t.replace(/[^0-9.]/g, ""))} placeholder="100" keyboardType="decimal-pad" style={{ flex: 1 }} />
              <UnitSwitch options={SERVING_UNITS as unknown as string[]} value={servingUnit} onChange={(v) => setServingUnit(v as any)} />
            </View>
            <Text style={{ fontSize: 11, color: INK_FAINT, fontFamily: MONO }}>Use "g" for solids, "ml" for liquids, or "piece" for whole items like an egg. You'll enter the actual amount each time you log it.</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Field label="Calories"><Input value={cal} onChangeText={(t) => setCal(t.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" /></Field>
            <Field label="Protein" hint="g"><Input value={protein} onChangeText={(t) => setProtein(t.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" /></Field>
            <Field label="Fiber" hint="g"><Input value={fiber} onChangeText={(t) => setFiber(t.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" /></Field>
          </View>
          <Btn onPress={saveFood}><Check size={15} color={PAPER} /><Text style={{ color: PAPER, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600" }}> Save to Food List</Text></Btn>
        </View>
      )}

      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>{MEALS.map((m) => <Chip key={m.id} active={pendingMeal === m.id} color={RUST} onPress={() => setPendingMeal(m.id)}>{m.label}</Chip>)}</View>

      <View style={{ gap: 12 }}>
        {dayEntries.length === 0 ? (
          <View style={{ paddingVertical: 16, alignItems: "center", borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, borderStyle: "dashed" }}>
            <Text style={{ fontSize: 14, color: INK_FAINT, fontFamily: MONO }}>Nothing logged yet today.</Text>
          </View>
        ) : MEALS.map((m) => {
          const items = dayEntries.filter((e) => (e.meal || "snack") === m.id);
          if (!items.length) return null;
          return (
            <View key={m.id}>
              <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1, fontWeight: "600", marginBottom: 6, color: INK_FAINT, fontFamily: MONO }}>{m.label}</Text>
              <View style={{ gap: 6 }}>
                {items.map((e) => editingEntryId === e.id ? (
                  <EditFoodLogRow key={e.id} entry={e} onCancel={() => setEditingEntryId(null)} onSave={(updates) => saveEditedEntry(e, updates)} />
                ) : (
                  <View key={e.id} style={{ padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: "600", fontSize: 14, color: INK, fontFamily: SERIF }}>
                        {e.name} {e.loggedAmount != null && <Text style={{ fontWeight: "400", color: INK_DIM, fontFamily: MONO, fontSize: 12 }}>· {e.loggedAmount}{e.loggedUnit || "g"}</Text>}
                      </Text>
                      <Text style={{ fontSize: 12, color: INK_DIM, fontFamily: MONO }}>{e.calories} cal · {e.protein}p · {e.fiber || 0}fib</Text>
                    </View>
                    <View style={{ flexDirection: "row", gap: 2 }}>
                      <IconBtn icon={Pencil} onPress={() => setEditingEntryId(e.id)} />
                      <IconBtn icon={Trash2} onPress={() => removeEntry(e.id)} color={RUST_DIM} />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </View>

      <View style={{ paddingTop: 8 }}>
        <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", marginBottom: 8, color: INK_DIM, fontFamily: MONO_MED }}>Shared Food List</Text>
        <Input value={search} onChangeText={setSearch} placeholder="Search foods…" style={{ marginBottom: 8 }} />
        {loading ? <ActivityIndicator color={RUST} />
          : filteredFoods.length === 0 ? (
            <View style={{ paddingVertical: 16, alignItems: "center", borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, borderStyle: "dashed" }}>
              <Text style={{ fontSize: 14, color: INK_FAINT, fontFamily: MONO }}>No foods yet — add one above to start the shared list.</Text>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled>
              <View style={{ gap: 6 }}>
                {filteredFoods.map((f) => editingFoodId === f.id ? (
                  <EditFoodLogRow key={f.id} entry={f} showServing onCancel={() => setEditingFoodId(null)} onSave={(updates) => saveEditedFood(f, updates)} />
                ) : (
                  <View key={f.id} style={{ padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 4, backgroundColor: PAPER_DIM, borderWidth: 1, borderColor: CARD_LINE }}>
                    <Pressable onPress={() => setLoggingFood(f)} style={{ flex: 1 }}>
                      <Text style={{ fontWeight: "600", fontSize: 14, color: INK, fontFamily: SERIF }} numberOfLines={1}>
                        {f.name} <Text style={{ fontWeight: "400", color: INK_DIM, fontFamily: MONO, fontSize: 12 }}>· per {f.servingAmount || 100}{f.servingUnit || "g"}</Text>
                      </Text>
                      <Text style={{ fontSize: 12, color: INK_DIM, fontFamily: MONO }}>{f.calories} cal · {f.protein}p · {f.fiber || 0}fib{f.addedBy ? ` · added by ${f.addedBy}` : ""}</Text>
                    </Pressable>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                      <IconBtn icon={Plus} onPress={() => setLoggingFood(f)} color={RUST} />
                      <IconBtn icon={Pencil} onPress={() => setEditingFoodId(f.id)} />
                      <IconBtn icon={Trash2} onPress={() => removeFood(f.id)} color={RUST_DIM} />
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}
      </View>

      {loggingFood && <LogAmountSheet food={loggingFood} onCancel={() => setLoggingFood(null)} onConfirm={(amt) => confirmLogAmount(loggingFood, amt)} />}
    </View>
  );
}
