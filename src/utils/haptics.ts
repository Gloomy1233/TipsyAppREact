import * as Haptics from "expo-haptics";
import { reportError } from "@/services/errors";

const tap = (style: Haptics.ImpactFeedbackStyle) =>
  Haptics.impactAsync(style).catch((e) => reportError(e, "haptics"));

/** Two taps, the second one softer, in time with a `Door` that shakes. */
export function twoTaps() {
  tap(Haptics.ImpactFeedbackStyle.Medium);
  setTimeout(() => tap(Haptics.ImpactFeedbackStyle.Light), 200);
}

/** The hot phone: a tick, and going off. */
export const tick = () => tap(Haptics.ImpactFeedbackStyle.Light);
export const goOff = () =>
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch((e) => reportError(e, "haptics"));
