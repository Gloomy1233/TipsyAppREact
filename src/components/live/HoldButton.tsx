import React from "react";
import { View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { AnimatedPressable, AppText } from "@/components/ui";
import { useScreenReader } from "@/hooks/useScreenReader";
import { duration } from "@/theme/motion";

export const HOLD_MS = 1000;

/** Fills up while it is held, so nobody does it by leaning on the phone. With a screen reader a tap is enough. */
export function HoldButton({ title, hint, onHeld }: { title: string; hint: string; onHeld: () => void }) {
  const reads = useScreenReader();
  const reduced = useReducedMotion();
  const fill = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  return (
    <AnimatedPressable
      accessibilityLabel={title}
      className="min-h-[56px] items-center justify-center overflow-hidden rounded-md border border-line-strong bg-surface px-5 py-2.5"
      haptic="light"
      delayLongPress={HOLD_MS}
      onPressIn={() => fill.set(withTiming(1, { duration: reduced ? 0 : HOLD_MS, easing: Easing.linear }))}
      onPressOut={() => {
        cancelAnimation(fill);
        fill.set(withTiming(0, { duration: duration.quick }));
      }}
      onLongPress={onHeld}
      onPress={reads ? onHeld : undefined}
    >
      {/* In a box of its own: Android takes the padding off a percentage, and it would stop short. */}
      <View className="absolute inset-0">
        <Animated.View className="h-full bg-warning-soft" style={style} />
      </View>
      <View className="items-center">
        <AppText variant="bodySemibold">{title}</AppText>
        {reads ? null : <AppText variant="micro">{hint}</AppText>}
      </View>
    </AnimatedPressable>
  );
}
