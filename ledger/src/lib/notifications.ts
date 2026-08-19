import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

const WEIGH_IN_CHANNEL = "weekly-weigh-in";
const WEIGH_IN_IDENTIFIER = "weekly-weigh-in-reminder";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

// Schedules a recurring "log your weigh-in" reminder — the check-in is tucked away under
// Progress > Weigh-In, easy to forget week to week without a nudge. Safe to call on every
// app start: it re-registers under the same identifier rather than stacking duplicates.
export async function ensureWeeklyWeighInReminder(): Promise<void> {
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    let granted = existing === "granted";
    if (!granted) {
      const { status } = await Notifications.requestPermissionsAsync();
      granted = status === "granted";
    }
    if (!granted) return;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(WEIGH_IN_CHANNEL, {
        name: "Weekly weigh-in reminder",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    await Notifications.cancelScheduledNotificationAsync(WEIGH_IN_IDENTIFIER).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: WEIGH_IN_IDENTIFIER,
      content: {
        title: "Weekly weigh-in",
        body: "It's been a week — log your weight to keep your trend line going.",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 2, // Monday (1 = Sunday)
        hour: 8,
        minute: 0,
        channelId: Platform.OS === "android" ? WEIGH_IN_CHANNEL : undefined,
      },
    });
  } catch {
    // Notifications are a nice-to-have — never let scheduling failures break the app.
  }
}
