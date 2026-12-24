import { AndroidHaptics, impactAsync, ImpactFeedbackStyle, notificationAsync, NotificationFeedbackType, performAndroidHapticsAsync } from "expo-haptics";
import { Platform } from "react-native";

/** Something to feel, for hands that don't look at the screen. */
export function buzz(kind: "tick" | "done" | "warn") {
  if (Platform.OS === "web") return;
  const go = kind === "tick" ? (Platform.OS === "android" ? performAndroidHapticsAsync(AndroidHaptics.Clock_Tick) : impactAsync(ImpactFeedbackStyle.Light)) : notificationAsync(kind === "done" ? NotificationFeedbackType.Success : NotificationFeedbackType.Warning);
  go.catch(() => {}); // Some phones can't.
}
