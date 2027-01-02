import React from "react";
import { View } from "react-native";
import Animated, { useReducedMotion, type CSSAnimationKeyframes } from "react-native-reanimated";

const BARS = [
  { ms: 430, low: 0.3 },
  { ms: 310, low: 0.45 },
  { ms: 520, low: 0.25 },
];
const dance = (low: number): CSSAnimationKeyframes => ({ from: { transform: [{ scaleY: low }] }, to: { transform: [{ scaleY: 1 }] } });
const KEYS = BARS.map(({ low }) => dance(low));

/**
 * Three bars that dance: music is playing right now. Only for the one party
 * that is on and mine, never in a list. Stands still when the phone asks for that.
 */
export function Beat({ color, size = 14 }: { color: string; size?: number }) {
  const reduced = useReducedMotion();
  return (
    <View
      className="flex-row items-end justify-center"
      style={{ width: size, height: size, gap: size / 7 }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {BARS.map(({ ms, low }, i) => (
        <Animated.View
          key={ms}
          style={[
            { flex: 1, height: size, borderRadius: size / 8, backgroundColor: color, transformOrigin: "bottom" },
            reduced
              ? { transform: [{ scaleY: low + 0.35 }] }
              : {
                  animationName: KEYS[i],
                  animationDuration: `${ms}ms`,
                  animationIterationCount: "infinite",
                  animationDirection: "alternate",
                  animationTimingFunction: "ease-in-out",
                },
          ]}
        />
      ))}
    </View>
  );
}
