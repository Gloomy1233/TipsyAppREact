import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { sway, swayFor, useSways } from "@/hooks/useSway";
import { alpha, type PaintName } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";

const turned = (degrees: number) => ({ transform: [{ rotate: `${degrees}deg` }] });
const LAMPS_MS = 24_000;
/** Where each lamp hangs, and how far it turns. Different times, so they never move together. */
const LAMPS: { paint: PaintName; left: `${number}%`; rest: number; swing: ReturnType<typeof swayFor> }[] = [
  { paint: "rose", left: "4%", rest: -18, swing: swayFor(sway(-18, 6, -34, turned), 5200, LAMPS_MS) },
  { paint: "pool", left: "40%", rest: 8, swing: swayFor(sway(8, -20, 24, turned), 6700, LAMPS_MS) },
  { paint: "honey", left: "72%", rest: 22, swing: swayFor(sway(22, 36, -4, turned), 5900, LAMPS_MS) },
];

/**
 * Three lamps over the party, while it is on. They swing when you come in, then
 * rest. Only turned, so a slow phone keeps up, and under the shade that the
 * words stand on, so they stay readable.
 */
export function PartyLights() {
  const sways = useSways();
  const { palette } = useTheme();
  return (
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden">
      {LAMPS.map(({ paint, left, rest, swing }) => (
        <Animated.View
          key={paint}
          style={[{ position: "absolute", top: -30, left, width: 110, height: 330, transformOrigin: "top" }, turned(rest), sways && swing]}
        >
          <LinearGradient colors={[alpha(palette.paint[paint], 0.75), alpha(palette.paint[paint], 0)]} style={{ flex: 1, borderRadius: 60 }} />
        </Animated.View>
      ))}
    </View>
  );
}
