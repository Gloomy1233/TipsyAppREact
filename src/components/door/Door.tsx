import React, { useEffect, useRef } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import type { PaintName } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";
import { duration, ease } from "@/theme/motion";

/**
 * - `closed`: not asked yet, or not opened.
 * - `ajar`: you knocked, light shows through the gap.
 * - `open`: you're in.
 * - `dark`: nobody home. Closed for good, over, or nothing here.
 */
export type DoorState = "closed" | "ajar" | "open" | "dark";

/** How far the leaf stands open, from 0 to 1. */
const GAP: Record<DoorState, number> = { closed: 0, ajar: 0.34, open: 1, dark: 0 };
const OPEN_DEGREES = 74;

export interface DoorProps {
  state?: DoorState;
  paint?: PaintName;
  /** Width. A door is one and a half times as high. */
  size?: number;
  height?: number;
  /** The sign on the door, usually an icon. */
  sign?: React.ReactNode;
  /** What stands in the light behind it. */
  children?: React.ReactNode;
  /** Knocks twice whenever this changes. */
  knock?: unknown;
  /** Says how things are. Left out where words beside it already do. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/** An arch: round on top, straight at the floor. Doors are for parties, circles are for people. */
export const arch = (width: number, sill = 4) => ({
  borderTopLeftRadius: width / 2,
  borderTopRightRadius: width / 2,
  borderBottomLeftRadius: sill,
  borderBottomRightRadius: sill,
});

/**
 * The front door, Tipsy's sign for "may I come in?". It swings inward on its
 * left hinge and lets the light out on the floor.
 */
export function Door({
  state = "closed",
  paint = "coral",
  size = 64,
  height = size * 1.5,
  sign,
  children,
  knock,
  label,
  style,
}: DoorProps) {
  const { palette } = useTheme();
  const reduced = useReducedMotion();
  const gap = useSharedValue(GAP[state]);
  const shake = useSharedValue(0);
  const lit = state !== "dark";

  useEffect(() => {
    gap.set(
      withTiming(GAP[state], { duration: reduced ? duration.quick : duration.door, easing: ease.hinge }),
    );
  }, [state, reduced, gap]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduced) return;
    const tap = (to: number) => withTiming(to, { duration: 55 });
    shake.set(withSequence(tap(1), tap(0), withTiming(0, { duration: 90 }), tap(0.8), tap(0)));
  }, [knock, reduced, shake]);

  const frame = Math.max(2, Math.round(size / 24));
  const leafWidth = size - frame * 2;

  const leaf = useAnimatedStyle(() => ({
    transform: [
      { perspective: size * 5 },
      { translateX: shake.get() * -1.5 },
      { rotateY: `${gap.get() * OPEN_DEGREES}deg` },
      { scale: 1 - shake.get() * 0.02 },
    ],
  }));
  // The leaf turns away from the light as it opens.
  const shade = useAnimatedStyle(() => ({ opacity: gap.get() * 0.32 }));
  const spill = useAnimatedStyle(() => ({
    opacity: interpolate(gap.get(), [0, 0.2, 1], [0, 0.7, 1]),
    transform: [{ scaleX: interpolate(gap.get(), [0, 1], [0.25, 1]) }],
  }));

  const spillHeight = size * 0.2;
  const detail = { position: "absolute", backgroundColor: palette.onPaint } as const;

  return (
    <View
      accessible={!!label}
      accessibilityRole={label ? "image" : undefined}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? "yes" : "no-hide-descendants"}
      style={[{ width: size, height: height + spillHeight }, style]}
    >
      {/* Light on the floor */}
      <Animated.View
        style={[{ position: "absolute", bottom: 0, left: 0, transformOrigin: ["0%", "0%", 0] }, spill]}
      >
        <Svg width={size * 1.3} height={spillHeight} viewBox="0 0 130 20" preserveAspectRatio="none">
          <Path d="M4 0H96L128 20H20z" fill={palette.paint.honey} opacity={palette.isDark ? 0.45 : 0.55} />
        </Svg>
      </Animated.View>

      {/* The room behind */}
      <View
        style={[
          arch(size),
          {
            width: size,
            height,
            overflow: "hidden",
            backgroundColor: lit ? palette.paint.honey : palette.sunken,
            alignItems: "center",
            justifyContent: "flex-end",
          },
        ]}
      >
        {children}
      </View>

      {/* The leaf */}
      <Animated.View
        style={[
          arch(leafWidth, 1),
          {
            position: "absolute",
            left: frame,
            top: frame,
            width: leafWidth,
            height: height - frame,
            backgroundColor: lit ? palette.paint[paint] : palette.wash[paint],
            transformOrigin: ["0%", "50%", 0],
            overflow: "hidden",
            alignItems: "center",
          },
          leaf,
        ]}
      >
        {sign ? (
          <View style={{ marginTop: height * 0.2 }}>{sign}</View>
        ) : (
          <View
            style={[
              detail,
              { top: height * 0.24, width: size * 0.12, height: size * 0.12, borderRadius: size },
              !lit && { backgroundColor: palette.inkFaint },
            ]}
          />
        )}
        {/* The knob */}
        <View
          style={[
            detail,
            {
              right: size * 0.1,
              top: height * 0.56,
              width: size * 0.11,
              height: size * 0.11,
              borderRadius: size,
            },
            !lit && { backgroundColor: palette.inkFaint },
          ]}
        />
        <Animated.View
          style={[
            { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: palette.onPaint },
            shade,
          ]}
        />
      </Animated.View>
    </View>
  );
}
