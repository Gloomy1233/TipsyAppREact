import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { View } from "react-native";
import Animated, { useReducedMotion, type CSSAnimationKeyframes } from "react-native-reanimated";
import { alpha, type PaintName } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";

const swing = (from: number, to: number): CSSAnimationKeyframes => ({
  from: { transform: [{ rotate: `${from}deg` }] },
  to: { transform: [{ rotate: `${to}deg` }] },
});
/** Where each lamp hangs, and how far it turns. Different times, so they never move together. */
const LAMPS: { paint: PaintName; left: `${number}%`; still: number; ms: number; move: CSSAnimationKeyframes }[] = [
  { paint: "rose", left: "4%", still: -18, ms: 5200, move: swing(-34, 6) },
  { paint: "pool", left: "40%", still: 8, ms: 6700, move: swing(24, -20) },
  { paint: "honey", left: "72%", still: 22, ms: 5900, move: swing(-4, 36) },
];

/**
 * Three lamps over the party, while it is on. Only turned, so a slow phone
 * keeps up, and under the shade that the words stand on, so they stay readable.
 */
export function PartyLights() {
  const reduced = useReducedMotion();
  const { palette } = useTheme();
  return (
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden">
      {LAMPS.map(({ paint, left, still, ms, move }) => (
        <Animated.View
          key={paint}
          style={[
            { position: "absolute", top: -30, left, width: 110, height: 330, transformOrigin: "top" },
            reduced
              ? { transform: [{ rotate: `${still}deg` }] }
              : {
                  animationName: move,
                  animationDuration: `${ms}ms`,
                  animationIterationCount: "infinite",
                  animationDirection: "alternate",
                  animationTimingFunction: "ease-in-out",
                },
          ]}
        >
          <LinearGradient colors={[alpha(palette.paint[paint], 0.75), alpha(palette.paint[paint], 0)]} style={{ flex: 1, borderRadius: 60 }} />
        </Animated.View>
      ))}
    </View>
  );
}
