import { useState, type ReactNode } from "react";
import { View, Text, TextInput, Pressable, type TextInputProps, type ViewStyle, type StyleProp } from "react-native";
import Svg, { Circle } from "react-native-svg";
import type { LucideIcon } from "lucide-react-native";
import {
  PAPER_HI, PAPER_DIM, INK, INK_DIM, INK_FAINT, CARD_LINE, RUST, RUST_DIM, MONO, MONO_MED, SERIF, SERIF_MED,
} from "@/theme";

// ---------- Btn ----------
type BtnVariant = "primary" | "ghost" | "subtle" | "text";
export function Btn({
  children, onPress, variant = "primary", disabled, style,
}: { children: ReactNode; onPress?: () => void; variant?: BtnVariant; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const styles: Record<BtnVariant, ViewStyle> = {
    primary: { backgroundColor: RUST },
    ghost: { backgroundColor: "transparent", borderWidth: 1.5, borderColor: CARD_LINE },
    subtle: { backgroundColor: PAPER_DIM },
    text: { backgroundColor: "transparent", paddingHorizontal: 0, paddingVertical: 0 },
  };
  const textColor = variant === "primary" ? PAPER_HI : variant === "text" ? RUST : INK;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[{
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7,
        paddingHorizontal: 16, paddingVertical: 11, borderRadius: 3, opacity: disabled ? 0.4 : 1,
      }, styles[variant], style]}
    >
      {typeof children === "string"
        ? <Text style={{ color: textColor, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600", letterSpacing: 0.3 }}>{children}</Text>
        : children}
    </Pressable>
  );
}

// helper to wrap icon + label children consistently inside Btn
export function BtnRow({ icon, label, color }: { icon: ReactNode; label: string; color: string }) {
  return (
    <>
      {icon}
      <Text style={{ color, fontFamily: MONO_MED, fontSize: 13, fontWeight: "600", letterSpacing: 0.3 }}>{label}</Text>
    </>
  );
}

// ---------- Field / label ----------
export function FieldLabel({ label, hint }: { label: string; hint?: string }) {
  return (
    <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED, marginBottom: 6 }}>
      {label}{hint ? <Text style={{ fontWeight: "400", textTransform: "none", letterSpacing: 0, color: INK_FAINT }}> · {hint}</Text> : null}
    </Text>
  );
}
export function Field({ label, hint, children, style }: { label: string; hint?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flex: 1, minWidth: 0 }, style]}>
      <FieldLabel label={label} hint={hint} />
      {children}
    </View>
  );
}

// ---------- Input ----------
export function Input(props: TextInputProps & { style?: StyleProp<ViewStyle> }) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={INK_FAINT}
      {...props}
      onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
      onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
      style={[{
        backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: focused ? RUST : CARD_LINE,
        color: INK, fontFamily: MONO, fontSize: 14, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 3, width: "100%",
      }, props.style]}
    />
  );
}

// ---------- UnitSwitch ----------
export function UnitSwitch<T extends string>({ options, value, onChange }: { options: T[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: "row", borderRadius: 3, overflow: "hidden", borderWidth: 1.5, borderColor: CARD_LINE }}>
      {options.map((opt) => (
        <Pressable key={opt} onPress={() => onChange(opt)} style={{ paddingHorizontal: 8, paddingVertical: 4, backgroundColor: value === opt ? RUST : "transparent" }}>
          <Text style={{ fontSize: 10, fontWeight: "700", textTransform: "uppercase", color: value === opt ? PAPER_HI : INK_DIM, fontFamily: MONO }}>{opt}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// ---------- Chip ----------
export function Chip({ active, color, onPress, children }: { active: boolean; color: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} style={{
      paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999,
      backgroundColor: active ? color : "transparent", borderWidth: 1.5, borderColor: active ? color : CARD_LINE,
    }}>
      <Text style={{ fontSize: 12, fontWeight: "600", color: active ? PAPER_HI : INK_DIM, fontFamily: MONO }}>{children}</Text>
    </Pressable>
  );
}

// ---------- IconBtn ----------
export function IconBtn({ icon: Icon, onPress, color = INK_FAINT, size = 15 }: { icon: LucideIcon; onPress: () => void; color?: string; size?: number }) {
  return (
    <Pressable onPress={onPress} style={{ padding: 6, borderRadius: 3 }}>
      <Icon size={size} color={color} />
    </Pressable>
  );
}

// ---------- LogCard ----------
export function LogCard({ children, accent = CARD_LINE, style }: { children: ReactNode; accent?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{
      backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, borderLeftWidth: 3, borderLeftColor: accent,
      borderRadius: 4, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12,
    }, style]}>
      {children}
    </View>
  );
}

// ---------- StatCard ----------
export function StatCard({ icon: Icon, label, value, unit, accent, sub }: { icon: LucideIcon; label: string; value: string | number; unit?: string; accent: string; sub?: string }) {
  return (
    <View style={{ flex: 1, padding: 14, borderRadius: 4, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, borderTopWidth: 3, borderTopColor: accent, minWidth: 0 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 }}>
        <Icon size={12} color={accent} />
        <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>{label}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
        <Text style={{ fontSize: 24, fontWeight: "600", color: INK, fontFamily: SERIF_MED }}>{value}</Text>
        {unit ? <Text style={{ fontSize: 12, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>{unit}</Text> : null}
      </View>
      {sub ? <Text style={{ fontSize: 11, marginTop: 4, color: INK_FAINT, fontFamily: MONO }}>{sub}</Text> : null}
    </View>
  );
}

// ---------- WeightInput: canonical kg value, displayed in lb or kg ----------
export function WeightInput({
  label, hint, valueKg, onChangeKg, unit, onUnitChange,
}: { label: string; hint?: string; valueKg: number | null; onChangeKg: (kg: number | null) => void; unit: "lb" | "kg"; onUnitChange: (u: "lb" | "kg") => void }) {
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const kgToLb = (kg: number) => kg / 0.453592;
  const lbToKg = (lb: number) => lb * 0.453592;
  const displayVal = valueKg == null ? "" : String(unit === "lb" ? round1(kgToLb(valueKg)) : round1(valueKg));
  const handleChange = (raw: string) => {
    const cleaned = raw.replace(/[^0-9.]/g, "");
    if (cleaned === "") { onChangeKg(null); return; }
    const num = Number(cleaned);
    onChangeKg(unit === "lb" ? lbToKg(num) : num);
  };
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
        <FieldLabelInline label={label} hint={hint} />
        <UnitSwitch options={["lb", "kg"]} value={unit} onChange={onUnitChange} />
      </View>
      <Input value={displayVal} onChangeText={handleChange} keyboardType="decimal-pad" placeholder={unit === "lb" ? "e.g. 170" : "e.g. 77"} />
    </View>
  );
}
function FieldLabelInline({ label, hint }: { label: string; hint?: string }) {
  return (
    <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2, fontWeight: "600", color: INK_DIM, fontFamily: MONO_MED }}>
      {label}{hint ? <Text style={{ fontWeight: "400", textTransform: "none", letterSpacing: 0, color: INK_FAINT }}> · {hint}</Text> : null}
    </Text>
  );
}

// ---------- HeightInput: canonical cm, displayed in ft/in or cm ----------
export function HeightInput({
  valueCm, onChangeCm, unit, onUnitChange,
}: { valueCm: number | null; onChangeCm: (cm: number | null) => void; unit: "ft/in" | "cm"; onUnitChange: (u: "ft/in" | "cm") => void }) {
  const cmToIn = (cm: number) => cm / 2.54;
  const inToCm = (inch: number) => inch * 2.54;
  const totalIn = valueCm ? cmToIn(valueCm) : 0;
  const ft = Math.floor(totalIn / 12);
  const inch = Math.round(totalIn % 12);
  const [ftStr, setFtStr] = useState(valueCm ? String(ft) : "");
  const [inStr, setInStr] = useState(valueCm ? String(inch) : "");
  const [cmStr, setCmStr] = useState(valueCm ? String(Math.round(valueCm)) : "");

  const commitFtIn = (f: string, i: string) => {
    setFtStr(f); setInStr(i);
    const fN = Number(f || 0), iN = Number(i || 0);
    onChangeCm(f === "" && i === "" ? null : inToCm(fN * 12 + iN));
  };
  const commitCm = (c: string) => {
    setCmStr(c);
    onChangeCm(c === "" ? null : Number(c));
  };

  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
        <FieldLabelInline label="Height" />
        <UnitSwitch options={["ft/in", "cm"]} value={unit} onChange={onUnitChange} />
      </View>
      {unit === "ft/in" ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Input value={ftStr} onChangeText={(t) => commitFtIn(t.replace(/\D/g, ""), inStr)} placeholder="ft" keyboardType="number-pad" style={{ flex: 1 }} />
          <Input value={inStr} onChangeText={(t) => commitFtIn(ftStr, t.replace(/\D/g, ""))} placeholder="in" keyboardType="number-pad" style={{ flex: 1 }} />
        </View>
      ) : (
        <Input value={cmStr} onChangeText={(t) => commitCm(t.replace(/\D/g, ""))} placeholder="cm" keyboardType="number-pad" />
      )}
    </View>
  );
}

// ---------- MacroRing: small radial progress ring (SVG, replaces Recharts RadialBarChart) ----------
export function MacroRing({ label, value, goal, color }: { label: string; value: number; goal: number; color: string }) {
  const pct = goal ? Math.min(100, (value / goal) * 100) : 0;
  const size = 64, stroke = 6, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  return (
    <View style={{ alignItems: "center" }}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={CARD_LINE} strokeWidth={stroke} fill="none" />
          <Circle
            cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none"
            strokeDasharray={`${c} ${c}`} strokeDashoffset={offset} strokeLinecap="round"
            rotation={-90} originX={size / 2} originY={size / 2}
          />
        </Svg>
        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 11, fontWeight: "700", color: INK, fontFamily: MONO }}>{value}</Text>
        </View>
      </View>
      <Text style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: 1, fontWeight: "600", marginTop: 4, color: INK_DIM, fontFamily: MONO_MED }}>{label}</Text>
    </View>
  );
}
