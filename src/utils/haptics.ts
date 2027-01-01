import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { reportError } from "@/services/errors";

const tap = (style: Haptics.ImpactFeedbackStyle) =>
  Haptics.impactAsync(style).catch((e) => reportError(e, "haptics"));

/** Knock, knock: the second one softer, in time with a `Door` that is knocked on. */
export function knockKnock() {
  tap(Haptics.ImpactFeedbackStyle.Medium);
  setTimeout(() => tap(Haptics.ImpactFeedbackStyle.Light), 200);
}

/**
 * One knuckle on wood. Android's own effect is short and hard; the vibration
 * behind `impactAsync` is too long and too soft there to follow a rhythm.
 */
export function knockOnce() {
  if (Platform.OS !== "android") return void tap(Haptics.ImpactFeedbackStyle.Rigid);
  Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press).catch((e) => reportError(e, "haptics"));
}

/** The hot phone: a tick, and going off. */
export const tick = () => tap(Haptics.ImpactFeedbackStyle.Light);
export const goOff = () =>
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch((e) => reportError(e, "haptics"));
