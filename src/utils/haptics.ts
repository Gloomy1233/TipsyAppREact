import * as Haptics from "expo-haptics";
import { reportError } from "@/services/errors";

const tap = (style: Haptics.ImpactFeedbackStyle) =>
  Haptics.impactAsync(style).catch((e) => reportError(e, "haptics"));

/** Knock, knock: the second one softer, in time with a `Door` that is knocked on. */
export function knockKnock() {
  tap(Haptics.ImpactFeedbackStyle.Medium);
  setTimeout(() => tap(Haptics.ImpactFeedbackStyle.Light), 200);
}
