import { useIsFocused } from "@react-navigation/native";
import { useReducedMotion, type CSSAnimationKeyframes } from "react-native-reanimated";

/**
 * Something that moves by itself for a while each time its page comes to the
 * front, and then rests. What never stops makes the phone draw the whole page
 * sixty times a second, all night, also under other pages.
 */
export function useSways(): boolean {
  const reduced = useReducedMotion();
  return useIsFocused() && !reduced;
}

/** From where it rests to `up`, to `down`, and back to rest, so it starts and stops without a jump. */
export function sway(rest: number, up: number, down: number, pose: (value: number) => CSSAnimationKeyframes["from"]): CSSAnimationKeyframes {
  const first = (Math.abs(up - rest) / Math.abs(up - down)) * 50;
  return { "0%": pose(rest), [`${first}%`]: pose(up), [`${first + 50}%`]: pose(down), "100%": pose(rest) };
}

/** `ms` is one way, from one end to the other. Whole rounds only, so it ends where it rests. */
export const swayFor = (keys: CSSAnimationKeyframes, ms: number, forMs: number) =>
  ({
    animationName: keys,
    animationDuration: `${2 * ms}ms`,
    animationIterationCount: Math.max(1, Math.round(forMs / (2 * ms))),
    animationTimingFunction: "ease-in-out",
  }) as const;
