import { View, Text, Pressable } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { DAYS, addDays, fmtDate, todayISO } from "@/lib/domain";
import { PAPER_DIM, PAPER_HI, CARD_LINE, INK, INK_DIM, INK_FAINT, RUST, SLATE, MOSS, MONO, MONO_MED, SERIF_MED } from "@/theme";

export function WeekStrip({
  weekStart, strengthDays, runDays, calorieDays, onSelectDay, selectedDay, onPrev, onNext,
}: {
  weekStart: string; strengthDays: Set<string>; runDays: Set<string>; calorieDays: Set<string>;
  onSelectDay: (d: string) => void; selectedDay: string; onPrev: () => void; onNext: () => void;
}) {
  const today = todayISO();
  return (
    <View style={{ borderBottomWidth: 1.5, borderBottomColor: CARD_LINE, backgroundColor: PAPER_DIM }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 }}>
        <Pressable onPress={onPrev} style={{ padding: 4 }}><ChevronLeft size={15} color={INK_DIM} /></Pressable>
        <Text style={{ fontSize: 11, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>
          {fmtDate(weekStart).split(",")[1]} – {fmtDate(addDays(weekStart, 6)).split(",")[1]}
        </Text>
        <Pressable onPress={onNext} style={{ padding: 4 }}><ChevronRight size={15} color={INK_DIM} /></Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 2, paddingHorizontal: 8, paddingBottom: 8 }}>
        {DAYS.map((d, i) => {
          const iso = addDays(weekStart, i);
          const isToday = iso === today;
          const isSelected = iso === selectedDay;
          const has = { s: strengthDays.has(iso), r: runDays.has(iso), c: calorieDays.has(iso) };
          const activeCount = [has.s, has.r, has.c].filter(Boolean).length;
          return (
            <Pressable
              key={iso}
              onPress={() => onSelectDay(iso)}
              style={{
                flex: 1, alignItems: "center", gap: 6, paddingVertical: 8, borderRadius: 4,
                backgroundColor: isSelected ? PAPER_HI : "transparent",
                borderWidth: 1.5, borderColor: isSelected ? CARD_LINE : "transparent",
              }}
            >
              {isToday && <View style={{ position: "absolute", top: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: RUST }} />}
              <Text style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: 1, fontWeight: "600", color: isSelected ? INK_DIM : INK_FAINT, fontFamily: MONO_MED }}>{d}</Text>
              <Text style={{ fontSize: 15, fontWeight: "600", color: isSelected ? RUST : activeCount > 0 ? INK : INK_FAINT, fontFamily: SERIF_MED }}>{iso.slice(8, 10)}</Text>
              <View style={{ flexDirection: "row", gap: 2, height: 6 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: has.s ? RUST : CARD_LINE }} />
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: has.r ? SLATE : CARD_LINE }} />
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: has.c ? MOSS : CARD_LINE }} />
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
