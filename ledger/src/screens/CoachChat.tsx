import { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { MessageCircle, Sparkles, RotateCcw, X, Send, TrendingUp, ClipboardList } from "lucide-react-native";
import * as api from "@/lib/api";
import { ApiError } from "@/lib/api";
import type { ChatMessage } from "@/lib/types";
import { PAPER, PAPER_DIM, PAPER_HI, CARD_LINE, INK, INK_DIM, INK_FAINT, RUST, MOSS, MONO, SERIF } from "@/theme";

function ChatBubble({ role, content }: { role: "user" | "assistant"; content: string }) {
  const isUser = role === "user";
  return (
    <View style={{ flexDirection: "row", justifyContent: isUser ? "flex-end" : "flex-start" }}>
      <View style={{
        maxWidth: "85%", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 6,
        backgroundColor: isUser ? RUST : PAPER_DIM, borderWidth: isUser ? 0 : 1.5, borderColor: CARD_LINE,
      }}>
        <Text style={{ fontSize: 14, lineHeight: 20, color: isUser ? PAPER_HI : INK, fontFamily: isUser ? MONO : undefined }}>{content}</Text>
      </View>
    </View>
  );
}

export function CoachButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{
      position: "absolute", bottom: 20, right: 20, width: 56, height: 56, borderRadius: 28,
      alignItems: "center", justifyContent: "center", backgroundColor: RUST,
      shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6,
    }}>
      <MessageCircle size={22} color={PAPER_HI} strokeWidth={2.2} />
    </Pressable>
  );
}

export function CoachChat({ open, onClose, displayName, onPlanSaved }: { open: boolean; onClose: () => void; displayName: string; onPlanSaved: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: `Hey ${displayName.split(" ")[0]} — I can see your training history, meals, and weigh-ins. Ask me about your training, form, what to eat, how to structure a session, or club exercises together.` },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (open) setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
  }, [open, messages.length, sending]);

  const send = async (overrideText?: string, wantsPlan = false) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;
    const newMessages: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(newMessages);
    setInput("");
    setSending(true);
    try {
      const { reply, planSaved } = await api.sendCoachMessage(newMessages, wantsPlan);
      const finalReply = planSaved ? `${reply}\n\nSaved to your Diet Plan section in the Calories tab — you can log any item straight from there.` : reply;
      setMessages((m) => [...m, { role: "assistant", content: finalReply }]);
      if (planSaved) onPlanSaved();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Something went wrong reaching the coach. Try again in a moment.";
      setMessages((m) => [...m, { role: "assistant", content: msg }]);
    } finally {
      setSending(false);
    }
  };

  const reviewWeek = () => send("Review my training history across strength, running, and nutrition — including specific comments on the meals I've actually logged and how my weight trend looks. What's going well, what should I watch, and what would you suggest going forward?");
  const dietPlan = () => send("Based on what I've actually been eating, build me a simple diet plan for the next few days. Prefer foods already in the shared family food list where they fit, and only suggest new foods where there's a real gap. Structure it by meal, and briefly explain why it fits my training load and macros.", true);

  if (!open) return null;

  // Deliberately not using RN's <Modal>: on Android it opens a separate native window that
  // doesn't reliably inherit the app's keyboard-resize behavior, which is what caused the
  // keyboard to cover the input and broke scrolling. Rendering in-tree like this behaves
  // exactly like the rest of the app (which already handles the keyboard correctly).
  return (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 50 }}>
      <Pressable onPress={onClose} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(35,32,26,0.5)" }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1, justifyContent: "flex-end" }}
        pointerEvents="box-none"
      >
        <View style={{ height: "85%", backgroundColor: PAPER, borderWidth: 1.5, borderColor: CARD_LINE, borderTopLeftRadius: 10, borderTopRightRadius: 10, overflow: "hidden" }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1.5, borderBottomColor: CARD_LINE, backgroundColor: PAPER_DIM }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: `${RUST}22` }}>
                <Sparkles size={14} color={RUST} />
              </View>
              <View>
                <Text style={{ fontSize: 14, fontWeight: "600", color: INK, fontFamily: SERIF }}>Coach</Text>
                <Text style={{ fontSize: 10, color: INK_FAINT, fontFamily: MONO }}>Knows your training history</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 4 }}>
              <Pressable onPress={() => setMessages(messages.slice(0, 1))} style={{ padding: 6 }}><RotateCcw size={14} color={INK_FAINT} /></Pressable>
              <Pressable onPress={onClose} style={{ padding: 6 }}><X size={18} color={INK_FAINT} /></Pressable>
            </View>
          </View>

          <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 10 }} keyboardShouldPersistTaps="handled">
            {messages.map((m, i) => <ChatBubble key={i} role={m.role} content={m.content} />)}
            {sending && (
              <View style={{ flexDirection: "row", justifyContent: "flex-start" }}>
                <View style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 6, backgroundColor: PAPER_DIM, borderWidth: 1.5, borderColor: CARD_LINE }}>
                  <Text style={{ color: INK_DIM, fontFamily: MONO, fontSize: 13 }}>…</Text>
                </View>
              </View>
            )}
          </ScrollView>

          <View style={{ padding: 12, gap: 8, borderTopWidth: 1.5, borderTopColor: CARD_LINE, backgroundColor: PAPER }}>
            {messages.length <= 1 && (
              <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                <Pressable onPress={reviewWeek} disabled={sending} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 4, backgroundColor: `${RUST}18`, borderWidth: 1.5, borderColor: `${RUST}55`, opacity: sending ? 0.4 : 1 }}>
                  <TrendingUp size={13} color={RUST} /><Text style={{ fontSize: 12, fontWeight: "600", color: RUST, fontFamily: MONO }}>Review my week</Text>
                </Pressable>
                <Pressable onPress={dietPlan} disabled={sending} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 4, backgroundColor: `${MOSS}18`, borderWidth: 1.5, borderColor: `${MOSS}55`, opacity: sending ? 0.4 : 1 }}>
                  <ClipboardList size={13} color={MOSS} /><Text style={{ fontSize: 12, fontWeight: "600", color: MOSS, fontFamily: MONO }}>Build a diet plan</Text>
                </Pressable>
              </View>
            )}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TextInput
                value={input} onChangeText={setInput} onSubmitEditing={() => send()}
                placeholder="Ask about form, programming, your data…" placeholderTextColor={INK_FAINT} editable={!sending}
                style={{ flex: 1, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: PAPER_HI, borderWidth: 1.5, borderColor: CARD_LINE, color: INK, fontFamily: MONO, fontSize: 14 }}
              />
              <Pressable onPress={() => send()} disabled={sending || !input.trim()} style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: RUST, opacity: sending || !input.trim() ? 0.4 : 1 }}>
                <Send size={16} color={PAPER_HI} />
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
