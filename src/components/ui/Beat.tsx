import React from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { sway, swayFor, useSways } from "@/hooks/useSway";

const tall = (scaleY: number) => ({ transform: [{ scaleY }] });
const BARS = [
  { ms: 430, low: 0.3, rest: 0.65 },
  { ms: 310, low: 0.45, rest: 0.85 },
  { ms: 520, low: 0.25, rest: 0.55 },
].map((bar) => ({ ...bar, dance: swayFor(sway(bar.rest, 1, bar.low, tall), bar.ms, 8000) }));

/**
 * Three bars that dance: music is playing right now. Only for the one party
 * that is on and mine, never in a list. They dance when you come to the page,
 * then rest. They stand still when the phone asks for that.
 */
export function Beat({ color, size = 14 }: { color: string; size?: number }) {
  const sways = useSways();
  return (
    <View
      className="flex-row items-end justify-center"
      style={{ width: size, height: size, gap: size / 7 }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {BARS.map(({ ms, rest, dance }) => (
        <Animated.View
          key={ms}
          style={[{ flex: 1, height: size, borderRadius: size / 8, backgroundColor: color, transformOrigin: "bottom" }, tall(rest), sways && dance]}
        />
      ))}
    </View>
  );
}
