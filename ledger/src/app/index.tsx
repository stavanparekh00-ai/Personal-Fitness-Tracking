import { View } from "react-native";
import { useAuth } from "@/state/AuthContext";
import { LoginScreen } from "@/screens/LoginScreen";
import { Onboarding } from "@/screens/Onboarding";
import { MainApp } from "@/screens/MainApp";
import { PAPER } from "@/theme";

export default function Index() {
  const { checkingSession, checkingProfile, user, profile } = useAuth();
  if (checkingSession) return <View style={{ flex: 1, backgroundColor: PAPER }} />;
  if (!user) return <LoginScreen />;
  if (checkingProfile) return <View style={{ flex: 1, backgroundColor: PAPER }} />;
  if (!profile) return <Onboarding displayName={user.displayName} />;
  return <MainApp />;
}
