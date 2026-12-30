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
import { copy } from "@/copy";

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
      accessibilityLabel={copy.skeleton.loadingAParty}
      className="overflow-hidden rounded-lg border border-line bg-surface"
    >
      <Skeleton className="h-[232px] w-full rounded-none" />
      <View className="gap-3 p-4">
        <Skeleton className="h-8 w-4/5 rounded-sm" />
        <Skeleton className="h-4 w-1/2 rounded-sm" />
        <View className="mt-1 flex-row items-center gap-2.5">
          <Skeleton className="h-9 w-9 rounded-full" />
          <Skeleton className="h-4 w-1/3 rounded-sm" />
        </View>
      </View>
    </View>
  );
}

export function RowSkeleton() {
  return (
    <View accessible accessibilityLabel={copy.skeleton.loading} className="flex-row items-center gap-3 py-3">
      <Skeleton className="h-12 w-12 rounded-full" />
      <View className="flex-1 gap-2">
        <Skeleton className="h-4 w-1/2 rounded-sm" />
        <Skeleton className="h-3 w-3/4 rounded-sm" />
      </View>
    </View>
  );
}
