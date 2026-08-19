import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Slot } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useFonts, Fraunces_500Medium, Fraunces_600SemiBold, Fraunces_700Bold } from "@expo-google-fonts/fraunces";
import { JetBrainsMono_400Regular, JetBrainsMono_500Medium, JetBrainsMono_700Bold } from "@expo-google-fonts/jetbrains-mono";
import { AuthProvider } from "@/state/AuthContext";
import { applyPendingUpdateIfAvailable } from "@/lib/updates";
import { PAPER } from "@/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fraunces_500Medium, Fraunces_600SemiBold, Fraunces_700Bold,
    JetBrainsMono_400Regular, JetBrainsMono_500Medium, JetBrainsMono_700Bold,
  });
  const [updateChecked, setUpdateChecked] = useState(false);

  useEffect(() => {
    applyPendingUpdateIfAvailable().finally(() => setUpdateChecked(true));
  }, []);

  const hideSplash = useCallback(() => {
    if (fontsLoaded && updateChecked) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, updateChecked]);

  useEffect(() => { hideSplash(); }, [hideSplash]);

  if (!fontsLoaded || !updateChecked) return <View style={{ flex: 1, backgroundColor: PAPER }} />;

  return (
    <AuthProvider>
      <View style={{ flex: 1, backgroundColor: PAPER }}>
        <Slot />
      </View>
    </AuthProvider>
  );
}
