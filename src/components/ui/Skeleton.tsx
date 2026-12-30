import React, { useEffect } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { cn } from "@/utils/cn";

/** The shape of what is coming, breathing slowly. */
export function Skeleton({ className, style: shape }: { className?: string; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    opacity.set(withRepeat(withTiming(0.5, { duration: 800 }), -1, true));
  }, [opacity, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View
      importantForAccessibility="no"
      className={cn("rounded-md bg-brand-soft", className)}
      style={[shape, style]}
    />
  );
}

export function EventCardSkeleton() {
  return (
    <View
      accessible
      accessibilityLabel="Loading a party"
      className="min-h-[208px] flex-row items-end gap-4 rounded-lg bg-surface pl-4"
    >
      <Skeleton className="h-[184px] w-[130px] rounded-b-[6px]" style={{ borderTopLeftRadius: 65, borderTopRightRadius: 65 }} />
      <View className="flex-1 gap-3 self-stretch py-4 pr-4">
        <Skeleton className="h-5 w-1/2 rounded-sm" />
        <Skeleton className="h-8 w-full rounded-sm" />
        <Skeleton className="h-5 w-3/4 rounded-sm" />
      </View>
    </View>
  );
}

export function RowSkeleton() {
  return (
    <View accessible accessibilityLabel="Loading" className="flex-row items-center gap-3 py-3">
      <Skeleton className="h-12 w-12 rounded-full" />
      <View className="flex-1 gap-2">
        <Skeleton className="h-4 w-1/2 rounded-sm" />
        <Skeleton className="h-3 w-3/4 rounded-sm" />
      </View>
    </View>
  );
}
