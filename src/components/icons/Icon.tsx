import React, { memo, useEffect, useRef } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import type { PaintName } from "@/theme/palette";
import { useMaterial, useTheme } from "@/theme/ThemeProvider";
import { duration, ease } from "@/theme/motion";
import { GLYPHS, type Glyph, type IconName, type Move } from "./glyphs";
import { MATERIAL } from "./material";

export type { IconName } from "./glyphs";

export interface IconProps {
  name: IconName;
  size?: number;
  /** The line. Ink, or on a wash the paint's own mark. */
  color?: string;
  /** The patch. Its usual paint if left out, `null` for a line only. */
  paint?: PaintName | null;
  /** On a painted surface: dark line, light patch, the same by day and night. */
  onPaint?: boolean;
  /** For things that are on or off: painted when on, a line when off. */
  active?: boolean;
  /** Makes its movement once, whenever this value changes. */
  play?: unknown;
  /** Also makes it when it first appears. For rare, happy moments. */
  playOnMount?: boolean;
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** How long each movement takes. */
const LENGTH: Record<Move, number> = {
  swing: 700,
  turn: 560,
  knock: 420,
  light: 620,
  travel: 420,
  draw: 380,
};
/** Longer than any line that draws itself. */
const DASH = 40;

/** Where the moving part is at `t`, from 0 to 1. Every movement ends where it began. */
function pose(move: Move, t: number, by: Glyph["by"], unit: number) {
  "worklet";
  const [x, y] = Array.isArray(by) ? by : [0, 0];
  const wave = Math.sin(Math.PI * t);
  const none = { translateX: 0, translateY: 0, scale: 1, rotate: 0 };
  switch (move) {
    case "swing":
      // Three swings, each smaller than the last.
      return { ...none, rotate: Math.sin(t * Math.PI * 5) * 18 * (1 - t) };
    case "turn":
      return { ...none, rotate: t * (typeof by === "number" ? by : 360) };
    case "knock":
      // Twice, the second softer.
      return { ...none, scale: 1 - Math.abs(Math.sin(t * Math.PI * 2)) * (t < 0.5 ? 0.2 : 0.12) };
    case "travel":
      return { ...none, translateX: x * wave * unit, translateY: y * wave * unit };
    default:
      return none;
  }
}

/** A lamp that flickers before it stays on. */
function flicker(t: number) {
  "worklet";
  if (t >= 1 || t <= 0) return 1;
  return t < 0.12 ? 0.2 : t < 0.26 ? 0.9 : t < 0.4 ? 0.3 : t < 0.55 ? 1 : t < 0.65 ? 0.6 : 1;
}

function useLook({ color, paint, onPaint, active }: IconProps, glyph: Glyph) {
  const { palette } = useTheme();
  const hue = paint === null ? null : (paint ?? glyph.paint ?? null);
  if (onPaint) {
    return { line: color ?? palette.onPaint, patch: hue ? palette.onPhoto : null, strength: 0.45 };
  }
  // By day, ink over paint. By night the line itself is lit and the patch is its glow.
  const lit = palette.isDark && hue && active !== false ? palette.mark[hue] : palette.ink;
  return {
    line: color ?? (active === false ? palette.inkDim : lit),
    patch: hue ? palette.paint[hue] : null,
    strength: palette.isDark ? 0.3 : 1,
  };
}

const stroke = (color: string, width: number) =>
  ({
    stroke: color,
    strokeWidth: width,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    fill: "none",
  }) as const;

function Line({ d, look, width }: { d: string; look: ReturnType<typeof useLook>; width: number }) {
  return <Path d={d} {...stroke(look.line, width)} />;
}

/** Printed a little off the line, like a hand-painted sign. */
const OFF = "translate(1.4 1.4)";

/** Material's own symbol: an outline, filled once it is chosen. It stands still. */
function Symbol({ name, size = 22, color, onPaint, active }: IconProps) {
  const { palette } = useTheme();
  const [line, fill] = MATERIAL[name];
  return (
    <Svg width={size} height={size} viewBox="0 -960 960 960">
      <Path
        d={active ? (fill ?? line) : line}
        fill={color ?? (onPaint ? palette.onPaint : active ? palette.ink : palette.inkDim)}
      />
    </Svg>
  );
}

/**
 * The app's icons. In pastel and neon an ink line and one patch of paint, in
 * the Material look Google's own symbols.
 *
 * Decorative by default. The button or row around it carries the words, for
 * the eye and for screen readers.
 */
export const Icon = memo(function Icon(props: IconProps) {
  const glyph = GLYPHS[props.name];
  const { size = 22, strokeWidth = 2, style } = props;
  const look = useLook(props, glyph);
  const material = useMaterial();
  const moves = props.play !== undefined || props.active !== undefined || props.playOnMount;
  const box = { width: size, height: size };
  const hidden = {
    accessible: false,
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants",
    pointerEvents: "none",
  } as const;

  if (material) {
    return (
      <View {...hidden} style={[box, style]}>
        <Symbol {...props} size={size} />
      </View>
    );
  }
  if (moves) {
    return (
      <View {...hidden} style={[box, style]}>
        <MovingIcon {...props} glyph={glyph} look={look} size={size} strokeWidth={strokeWidth} />
      </View>
    );
  }
  return (
    <View {...hidden} style={[box, style]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {look.patch && glyph.patch ? (
          <Path d={glyph.patch} fill={look.patch} opacity={look.strength} transform={OFF} />
        ) : null}
        <Line d={(glyph.still ?? "") + glyph.moving} look={look} width={strokeWidth} />
      </Svg>
    </View>
  );
});

function MovingIcon({
  glyph,
  look,
  size,
  strokeWidth,
  active,
  play,
  playOnMount,
}: IconProps & {
  glyph: Glyph;
  look: ReturnType<typeof useLook>;
  size: number;
  strokeWidth: number;
}) {
  const reduced = useReducedMotion();
  const t = useSharedValue(1);
  const on = useSharedValue(active === false ? 0 : 1);
  const first = useRef(true);

  useEffect(() => {
    const start = first.current ? !!playOnMount : active !== false;
    first.current = false;
    if (!start || reduced) return;
    t.set(0);
    t.set(withTiming(1, { duration: LENGTH[glyph.move], easing: ease.out }));
  }, [play, active, playOnMount, reduced, glyph.move, t]);

  useEffect(() => {
    on.set(withTiming(active === false ? 0 : 1, { duration: duration.quick }));
  }, [active, on]);

  const { move, by, at } = glyph;
  const unit = size / 24;
  const partStyle = useAnimatedStyle(() => {
    const p = pose(move, t.get(), by, unit);
    return {
      transform: [
        { translateX: p.translateX },
        { translateY: p.translateY },
        { rotate: `${p.rotate}deg` },
        { scale: p.scale },
      ],
    };
  });
  const patchStyle = useAnimatedStyle(() => ({
    opacity: on.get() * (move === "light" ? flicker(t.get()) : 1),
  }));

  const layer = { position: "absolute", width: size, height: size } as const;
  const origin = at ? [at[0] * unit, at[1] * unit, 0] : ["50%", "50%", 0];
  // What shows the paint moves with it, if all of the line does.
  const together = !glyph.still && move !== "draw";
  const patch =
    look.patch && glyph.patch ? (
      <Animated.View style={[layer, patchStyle]}>
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d={glyph.patch} fill={look.patch} opacity={look.strength} transform={OFF} />
        </Svg>
      </Animated.View>
    ) : null;

  return (
    <>
      {together ? null : patch}
      {glyph.still ? (
        <Svg width={size} height={size} viewBox="0 0 24 24" style={layer}>
          <Line d={glyph.still} look={look} width={strokeWidth} />
        </Svg>
      ) : null}
      <Animated.View style={[layer, { transformOrigin: origin }, partStyle]}>
        {together ? patch : null}
        <Svg width={size} height={size} viewBox="0 0 24 24">
          {move === "draw" ? (
            <DrawnPath d={glyph.moving} t={t} color={look.line} width={strokeWidth} />
          ) : (
            <Line d={glyph.moving} look={look} width={strokeWidth} />
          )}
        </Svg>
      </Animated.View>
    </>
  );
}

function DrawnPath({ d, t, color, width }: { d: string; t: SharedValue<number>; color: string; width: number }) {
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: DASH * (1 - t.get()) }));
  return (
    <AnimatedPath d={d} {...stroke(color, width)} strokeDasharray={[DASH, DASH]} animatedProps={drawn} />
  );
}
