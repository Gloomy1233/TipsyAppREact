import React, { useCallback } from "react";
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";

const AnimatedPressableBase = Animated.createAnimatedComponent(Pressable);

export interface AnimatedPressableProps extends PressableProps {
  /** Scale applied while pressed. */
  pressScale?: number;
  /** Optional opacity dip while pressed. */
  pressOpacity?: number;
  /** Says how things are ("You're in"), so it stays readable while disabled. */
  isStatus?: boolean;
  haptic?: boolean | "light" | "medium" | "success";
  className?: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Base interactive surface: spring scale-down on press + optional haptics.
 * Every button, card and list row in the app builds on this.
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
  const dimmed = !!rest.disabled && !isStatus;

  // Here and not in a class: this opacity would win from it.
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: withSpring(pressed.value ? pressScale : 1, {
          damping: 18,
          stiffness: 320,
        }),
      },
    ],
    opacity: withTiming(dimmed ? 0.45 : pressed.value ? pressOpacity : 1, { duration: 90 }),
  }));

  const handlePress = useCallback<NonNullable<PressableProps["onPress"]>>(
    (e) => {
      if (haptic) {
        const style =
          haptic === "medium"
            ? Haptics.ImpactFeedbackStyle.Medium
            : Haptics.ImpactFeedbackStyle.Light;
        if (haptic === "success") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          Haptics.impactAsync(style);
        }
      }
      onPress?.(e);
    },
    [haptic, onPress],
  );

  return (
    <AnimatedPressableBase
      style={[animatedStyle, style]}
      onPressIn={(e) => {
        pressed.value = 1;
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.value = 0;
        onPressOut?.(e);
      }}
      onPress={handlePress}
      {...rest}
    >
      {children}
    </AnimatedPressableBase>
  );
}
