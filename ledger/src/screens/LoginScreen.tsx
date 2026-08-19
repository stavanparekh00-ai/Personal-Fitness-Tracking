import { useState } from "react";
import { View, Text, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useAuth } from "@/state/AuthContext";
import { ApiError } from "@/lib/api";
import { Btn, Field, Input } from "@/components/primitives";
import { PAPER, PAPER_HI, PAPER_DIM, CARD_LINE, INK, INK_DIM, INK_FAINT, RUST, RUST_DIM, MONO, MONO_MED, SERIF } from "@/theme";

type Mode = "login" | "signup";

export function LoginScreen() {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    if (!name.trim()) { setError("Enter your name."); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        await signup(name.trim(), password);
      } else {
        await login(name.trim(), password);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong — try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: PAPER }} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "android" ? 0 : 0}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ marginBottom: 36, alignItems: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 16, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1.5, borderColor: CARD_LINE, backgroundColor: PAPER_HI }}>
            <Text style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 2, fontWeight: "600", color: RUST, fontFamily: MONO_MED }}>Fitness Tracker</Text>
          </View>
          <Text style={{ fontSize: 48, fontWeight: "600", color: INK, fontFamily: SERIF }}>FitLog</Text>
          <Text style={{ fontSize: 14, marginTop: 10, color: INK_DIM, fontFamily: MONO }}>strength · miles · fuel</Text>
        </View>

        <View style={{ padding: 20, borderRadius: 6, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE }}>
          <View style={{ flexDirection: "row", marginBottom: 20, gap: 4, padding: 4, borderRadius: 4, backgroundColor: PAPER_DIM }}>
            {(["login", "signup"] as Mode[]).map((m) => (
              <Btn key={m} variant={mode === m ? "primary" : "text"} onPress={() => { setMode(m); setError(""); }} style={{ flex: 1 }}>
                {m === "login" ? "Log In" : "New Account"}
              </Btn>
            ))}
          </View>

          <View style={{ gap: 16 }}>
            <Field label="Name">
              <Input value={name} onChangeText={setName} placeholder="e.g. Stavan" autoCapitalize="words" autoComplete="username" />
            </Field>
            <Field label="Password" hint="6+ characters">
              <Input value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry autoComplete="password" returnKeyType="done" onSubmitEditing={submit} />
            </Field>
            {error ? (
              <Text style={{ fontSize: 12, fontWeight: "600", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 3, color: RUST_DIM, backgroundColor: `${RUST}22`, fontFamily: MONO }}>{error}</Text>
            ) : null}
            <Btn onPress={submit} disabled={busy}>{busy ? "…" : mode === "login" ? "Log In" : "Create Account"}</Btn>
          </View>
        </View>
        <Text style={{ fontSize: 12, textAlign: "center", marginTop: 24, color: INK_FAINT, fontFamily: MONO }}>
          Family members sign up with their own name.{"\n"}Workouts stay private; the food list is shared.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
