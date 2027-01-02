import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { ease } from "@/theme/motion";
import type { PaintName } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";

const COLORS: PaintName[] = ["honey", "coral", "pistachio", "lilac", "pool", "rose"];
/** Fixed, so that it looks thrown and never lands twice as well: angle, how far, size, whether it is long. */
const PIECES = Array.from({ length: 16 }, (_, i) => ({
  angle: (i / 16) * Math.PI * 2 + (i % 3) * 0.13,
  far: 0.62 + ((i * 7) % 10) / 26,
  size: 7 + (i % 3) * 3,
  long: i % 2 === 0,
  paint: COLORS[i % COLORS.length]!,
}));
const LASTS = 1100;

/**
 * Paper flying off in every direction, once. For a moment two people made happen:
 * they met, they were let in, a row is full. Lies behind what it celebrates, and
 * isn't there when the phone asks for less movement.
 */
export function Burst({ play, radius = 150 }: { /** Goes off when it changes, and when it first appears. */ play: string | number; radius?: number }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    t.set(0);
    t.set(withTiming(1, { duration: LASTS, easing: ease.out }));
  }, [play, reduced, t]);
  if (reduced) return null;
  return (
    <View pointerEvents="none" className="absolute inset-0 items-center justify-center" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {PIECES.map((piece) => (
        <Piece key={piece.angle} {...piece} t={t} radius={radius} />
      ))}
    </View>
  );
}

function Piece({ angle, far, size, long, paint, t, radius }: (typeof PIECES)[number] & { t: SharedValue<number>; radius: number }) {
  const { palette } = useTheme();
  const style = useAnimatedStyle(() => {
    const at = t.get();
    return {
      opacity: at === 0 ? 0 : 1 - Math.max(0, at - 0.55) / 0.45,
      transform: [
        { translateX: Math.cos(angle) * far * radius * at },
        // It falls a little at the end, as paper does.
        { translateY: Math.sin(angle) * far * radius * at + 46 * at * at },
        { rotate: `${at * 300 * (long ? 1 : -1)}deg` },
        { scale: 0.4 + Math.min(1, at * 4) * 0.6 },
      ],
    };
  });
  return <Animated.View style={[{ position: "absolute", width: size, height: long ? size * 1.9 : size, borderRadius: long ? 3 : size, backgroundColor: palette.paint[paint] }, style]} />;
}
