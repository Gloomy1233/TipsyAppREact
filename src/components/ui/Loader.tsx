import React, { useEffect } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useMaterial, useTheme } from "@/theme/ThemeProvider";
import { copy } from "@/copy";

const WINDOWS = [0, 1, 2];

function Window({ i, t, color, size }: { i: number; t: SharedValue<number>; color: string; size: number }) {
  // Each is brightest a third of the round after the one before.
  const style = useAnimatedStyle(() => {
    const phase = (t.get() - i / 3 + 1) % 1;
    return { opacity: 0.25 + 0.75 * Math.max(0, Math.cos(phase * Math.PI * 2)) };
  });
  return (
    <Animated.View
      style={[
        {
          width: size * 0.42,
          height: size * 0.72,
          borderTopLeftRadius: size,
          borderTopRightRadius: size,
          borderBottomLeftRadius: 1,
          borderBottomRightRadius: 1,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

/** Material's circular indicator. */
function Ring({ t, color, size }: { t: SharedValue<number>; color: string; size: number }) {
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${t.get() * 360}deg` }] }));
  const width = Math.max(2, size * 0.12);
  const r = (size - width) / 2;
  const round = 2 * Math.PI * r;
  return (
    <Animated.View style={[{ width: size, height: size }, turn]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={[round * 0.7, round]}
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
}

/** Someone's coming: three windows light up in turn. In place of every spinner. */
export function Loader({ size = 18, color, label = copy.loader.loading }: { size?: number; color?: string; label?: string }) {
  const { palette } = useTheme();
  const material = useMaterial();
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    t.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.linear }), -1));
  }, [reduced, t]);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      className="flex-row items-end"
      style={{ gap: size * 0.16 }}
    >
      {material ? (
        <Ring t={t} color={color ?? palette.brand} size={size} />
      ) : (
        WINDOWS.map((i) => <Window key={i} i={i} t={t} color={color ?? palette.brand} size={size} />)
      )}
    </View>
  );
}
