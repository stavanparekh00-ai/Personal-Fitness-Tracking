import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

// expo-secure-store has no Keychain/Keystore to back onto on web, so it's a no-op there.
// This wrapper keeps the rest of the app oblivious to platform — native builds (the actual
// target per the spec) get real secure storage; a web build/dev-preview falls back to
// localStorage, which is fine since nothing here is more sensitive than a session token.
export async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    try { return window.localStorage.getItem(key); } catch { return null; }
  }
  return SecureStore.getItemAsync(key);
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    try { window.localStorage.setItem(key, value); } catch {}
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function deleteSecureItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    try { window.localStorage.removeItem(key); } catch {}
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
