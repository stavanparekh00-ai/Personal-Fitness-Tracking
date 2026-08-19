import * as Updates from "expo-updates";

// expo-updates' default behavior only *applies* a downloaded update on the NEXT cold start
// after the one that downloaded it — so a person has to close and reopen the app twice to
// actually see a change, which reads as "nothing happened." This checks eagerly on launch
// and reloads immediately once the new bundle is ready, so one reopen is enough.
export async function applyPendingUpdateIfAvailable(): Promise<void> {
  if (__DEV__ || !Updates.isEnabled) return;
  try {
    const result = await Updates.checkForUpdateAsync();
    if (result.isAvailable) {
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    }
  } catch {
    // offline, or the check failed — just continue booting with whatever bundle is already installed.
  }
}
