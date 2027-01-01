import React, { useCallback } from "react";
import {
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { cssInterop } from "nativewind";
import { duration, ease, spring } from "@/theme/motion";
import { alpha } from "@/theme/palette";
import { useMaterial, useTheme } from "@/theme/ThemeProvider";

const AnimatedPressableBase = Animated.createAnimatedComponent(Pressable);
// As in `interop.ts`.
if (Platform.OS === "web") cssInterop(AnimatedPressableBase, { className: "style" });

export interface AnimatedPressableProps extends PressableProps {
  /** Scale applied while pressed. */
  pressScale?: number;
  /** Optional opacity dip while pressed. For wide rows, which shouldn't shrink. */
  pressOpacity?: number;
  /** Says how things are ("You're in"), so it stays readable while disabled. */
  isStatus?: boolean;
  haptic?: boolean | "light" | "medium" | "success";
  className?: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Base of everything you can tap: it gives a little under the finger, and can
 * answer with a tap of its own. In the Material look it ripples
 * too. A button for screen readers unless told otherwise.
 */
export function AnimatedPressable({
  pressScale = 0.97,
  pressOpacity = 1,
  isStatus = false,
  haptic = false,
  onPressIn,
  onPressOut,
  onPress,
  style,
  children,
  ...rest
}: AnimatedPressableProps) {
  const pressed = useSharedValue(0);
  const reduced = useReducedMotion();
  const { palette } = useTheme();
  const material = useMaterial();
  const scale = pressScale;
  const dimmed = !!rest.disabled && !isStatus;
  // Without movement the press must still show.
  const down = material ? 1 : reduced ? Math.min(pressOpacity, 0.7) : pressOpacity;

  // Here and not in a class: this opacity would win from it.
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.get() * (reduced ? 0 : 1 - scale) }],
    opacity: withTiming(dimmed ? 0.45 : 1 - pressed.get() * (1 - down), { duration: 90 }),
  }));

  const handlePress = useCallback<NonNullable<PressableProps["onPress"]>>(
    (e) => {
      if (haptic === "success") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else if (haptic) {
        Haptics.impactAsync(
          haptic === "medium"
            ? Haptics.ImpactFeedbackStyle.Medium
            : Haptics.ImpactFeedbackStyle.Light,
        );
      }
      onPress?.(e);
    },
    [haptic, onPress],
  );

  return (
    <AnimatedPressableBase
      accessibilityRole="button"
      pressRetentionOffset={16}
      android_ripple={material ? { color: alpha(palette.ink, 0.12), foreground: true } : undefined}
      style={[animatedStyle, style]}
      onPressIn={(e) => {
        pressed.set(withTiming(1, { duration: duration.press, easing: ease.out }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.set(reduced ? 0 : withSpring(0, spring.pop));
        onPressOut?.(e);
      }}
      onPress={handlePress}
      {...rest}
    >
      {children}
    </AnimatedPressableBase>
  );
}
