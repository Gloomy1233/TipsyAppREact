import React, { useEffect, useRef } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { AppText } from "@/components/ui/AppText";
import type { PaintName } from "@/theme/palette";
import { useGlow, useMaterial, useTheme } from "@/theme/ThemeProvider";
import { duration, ease } from "@/theme/motion";
import { StatusTile } from "./StatusTile";

/**
 * - `closed`: not asked yet, or not opened.
 * - `ajar`: you knocked, light shows through the gap.
 * - `open`: you're in.
 * - `dark`: nobody home. Closed for good, over, or nothing here.
 */
export type DoorState = "closed" | "ajar" | "open" | "dark";

/** How far the leaf stands open, from 0 to 1. It comes towards you, so less than half shows hardly any gap. */
const GAP: Record<DoorState, number> = { closed: 0, ajar: 0.68, open: 1, dark: 0 };
const OPEN_DEGREES = -73;

export interface DoorProps {
  state?: DoorState;
  paint?: PaintName;
  /** Width. A door is one and a half times as high. */
  size?: number;
  height?: number;
  /** The sign on the door, usually an icon. */
  sign?: React.ReactNode;
  /** What stands in the light behind it, in the part the leaf leaves free. A mirror ball if left out. */
  children?: React.ReactNode;
  /** The bell plate: whose door it is. Only on large doors, and never read out. */
  plate?: string;
  /** Knocks twice whenever this changes. */
  knock?: unknown;
  /** Knocks in somebody's own rhythm: `push` of `useBeat`. */
  push?: SharedValue<number>;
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

/** The lit room: brighter towards the far wall, a floor, and a mirror ball if nobody stands there. */
function Room({ size, height, ball }: { size: number; height: number; ball: boolean }) {
  const { palette } = useTheme();
  const { honey } = palette.paint;
  const floor = height * 0.8;
  const x = size * 0.7;
  const y = height * 0.34;
  const r = size * 0.1;
  const thin = Math.max(1, size * 0.016);
  return (
    <Svg width={size} height={height} style={{ position: "absolute" }}>
      <Defs>
        <RadialGradient id="lamp" cx="68%" cy="42%" rx="62%" ry="52%">
          <Stop offset="0" stopColor={palette.onPhoto} stopOpacity={0.85} />
          <Stop offset="1" stopColor={palette.onPhoto} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={size} height={height} fill={honey} />
      <Rect width={size} height={height} fill="url(#lamp)" />
      {/* The floor runs away from you, to where the back wall stands. */}
      <Path
        d={`M0 ${height}L${size * 0.2} ${floor}H${size * 0.88}L${size} ${height}z`}
        fill={palette.onPaint}
        opacity={0.13}
      />
      {ball ? (
        <>
          <Path d={`M${x} 0V${y - r}`} stroke={palette.onPaint} strokeWidth={thin} />
          <Circle cx={x} cy={y} r={r} fill={palette.paint.rose} stroke={palette.onPaint} strokeWidth={thin} />
          <Path
            d={`M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}M${x - r * 0.8} ${y - r * 0.55}Q${x} ${y - r * 0.2} ${x + r * 0.8} ${y - r * 0.55}M${x - r * 0.8} ${y + r * 0.55}Q${x} ${y + r * 0.9} ${x + r * 0.8} ${y + r * 0.55}`}
            stroke={palette.onPaint}
            strokeWidth={thin * 0.8}
            fill="none"
          />
        </>
      ) : null}
    </Svg>
  );
}

/**
 * The front door, Tipsy's sign for "may I come in?". It swings towards you on
 * its left hinge and lets the light out on the floor. In the Material look it is
 * a `StatusTile`.
 */
export function Door(props: DoorProps) {
  return useMaterial() ? <StatusTile {...props} /> : <WoodenDoor {...props} />;
}

function WoodenDoor({
  state = "closed",
  paint = "coral",
  size = 64,
  height = size * 1.5,
  sign,
  children,
  plate,
  knock,
  push,
  label,
  style,
}: DoorProps) {
  const { palette } = useTheme();
  const glow = useGlow();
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

  const leaf = useAnimatedStyle(() => {
    const pushed = shake.get() + (push?.get() ?? 0);
    return {
      transform: [
        { perspective: size * 5 },
        { translateX: pushed * -1.5 },
        { rotateY: `${gap.get() * OPEN_DEGREES}deg` },
        { scale: 1 - pushed * 0.02 },
      ],
    };
  });
  // The leaf turns its face from the light as it opens, and its edge into it.
  const shade = useAnimatedStyle(() => ({ opacity: gap.get() * 0.2 }));
  const edge = useAnimatedStyle(() => ({ opacity: interpolate(gap.get(), [0, 0.3], [0, 1], "clamp") }));
  // Light falls through the gap, so it grows from the side the door opens on.
  const spill = useAnimatedStyle(() => ({
    opacity: interpolate(gap.get(), [0, 0.4, 1], [0, 0.6, 1]),
    transform: [{ scaleX: interpolate(gap.get(), [0, 1], [0.3, 1]) }],
  }));

  const spillHeight = size * 0.24;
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
        style={[
          { position: "absolute", bottom: 0, left: size * 0.36, transformOrigin: ["70%", "0%", 0] },
          spill,
        ]}
      >
        <Svg width={size} height={spillHeight} viewBox="0 0 100 24" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="spill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={palette.paint.honey} stopOpacity={palette.isDark ? 0.75 : 0.95} />
              <Stop offset="1" stopColor={palette.paint.honey} stopOpacity={0.08} />
            </LinearGradient>
          </Defs>
          <Path d="M2 0H63L99 24H12z" fill="url(#spill)" />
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
            alignItems: "flex-end",
            justifyContent: "flex-end",
          },
          lit ? glow(state === "closed" ? paint : "honey", size * 0.14) : null,
        ]}
      >
        {state === "ajar" || state === "open" ? <Room size={size} height={height} ball={!children} /> : null}
        {children ? <View style={{ marginRight: size * 0.06 }}>{children}</View> : null}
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
        {plate ? (
          <View
            style={{
              position: "absolute",
              top: height * 0.66,
              maxWidth: leafWidth * 0.82,
              paddingHorizontal: size * 0.05,
              paddingVertical: size * 0.02,
              borderRadius: size * 0.04,
              backgroundColor: palette.onPhoto,
            }}
          >
            <AppText
              className="text-center font-display text-on-paint"
              allowFontScaling={false}
              numberOfLines={2}
              style={{ fontSize: size * 0.12, lineHeight: size * 0.135 }}
            >
              {plate}
            </AppText>
          </View>
        ) : null}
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
        {/* The edge of the wood, where the room's light catches it. */}
        <Animated.View
          style={[
            {
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              width: Math.max(3, size * 0.07),
              backgroundColor: palette.onPhoto,
            },
            edge,
          ]}
        />
      </Animated.View>
    </View>
  );
}
