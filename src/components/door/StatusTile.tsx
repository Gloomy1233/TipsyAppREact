import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { Icon, type IconName } from "@/components/icons/Icon";
import { AppText } from "@/components/ui/AppText";
import { duration, spring } from "@/theme/motion";
import { useTheme } from "@/theme/ThemeProvider";
import type { DoorProps, DoorState } from "./Door";

/** From a square to a circle: the further you are in, the rounder it gets. */
const ROUND: Record<DoorState, number> = { closed: 0.26, ajar: 0.36, open: 0.5, dark: 0.26 };
const SIGN: Partial<Record<DoorState, IconName>> = { ajar: "clock", open: "check" };

/**
 * The door in the Material look: no door at all, but a container whose color,
 * icon and shape say how things stand. It takes what `Door` takes.
 */
export function StatusTile({ state = "closed", paint = "coral", size = 64, sign, children, plate, knock, push, label, style }: DoorProps) {
  const { palette } = useTheme();
  const reduced = useReducedMotion();
  const round = useSharedValue(ROUND[state]);
  const bump = useSharedValue(0);

  useEffect(() => {
    round.set(reduced ? withTiming(ROUND[state], { duration: duration.quick }) : withSpring(ROUND[state], spring.settle));
  }, [state, reduced, round]);
  useEffect(() => {
    if (knock === undefined || knock === false || reduced) return;
    bump.set(1);
    bump.set(withSpring(0, spring.settle));
  }, [knock, reduced, bump]);

  const shape = useAnimatedStyle(() => ({
    borderRadius: round.get() * size,
    transform: [{ scale: 1 + (bump.get() + (push?.get() ?? 0)) * 0.06 }],
  }));
  const fill = { closed: palette.paint[paint], ajar: palette.paint.honey, open: palette.paint.pistachio, dark: palette.sunken }[state];
  // The paints are the same by day and night, so what stands on them is too.
  const ink = state === "dark" ? palette.inkDim : palette.onPaint;
  const icon = SIGN[state];

  return (
    <View
      accessible={!!label}
      accessibilityRole={label ? "image" : undefined}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? "yes" : "no-hide-descendants"}
      style={[style, { width: size, marginLeft: 0 }]}
    >
      <Animated.View
        style={[{ width: size, height: size, alignItems: "center", justifyContent: "center", backgroundColor: fill }, shape]}
      >
        {children ?? (icon ? <Icon name={icon} size={Math.max(14, size * 0.44)} color={ink} active /> : (sign ?? <Icon name="party" size={Math.max(14, size * 0.44)} color={ink} />))}
      </Animated.View>
      {plate && size > 150 ? (
        <AppText variant="subheading" className="mt-4 text-center" numberOfLines={2}>
          {plate}
        </AppText>
      ) : null}
    </View>
  );
}
