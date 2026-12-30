import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { cn } from "@/utils/cn";

export function Skeleton({ className, height }: { className?: string; height?: number }) {
  const opacity = useSharedValue(0.4);
  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.9, { duration: 700 }),
        withTiming(0.4, { duration: 700 }),
      ),
      -1,
    );
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      className={cn("rounded-md bg-sunken", className)}
      style={[height ? { height } : null, style]}
    />
  );
}

export function EventCardSkeleton() {
  return (
    <View className="gap-3 rounded-lg border border-line bg-surface p-3">
      <Skeleton className="h-44 w-full rounded-md" />
      <Skeleton className="h-5 w-3/4" />
      <View className="flex-row gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-16" />
      </View>
    </View>
  );
}

export function RowSkeleton() {
  return (
    <View className="flex-row items-center gap-3 py-3">
      <Skeleton className="h-12 w-12 rounded-full" />
      <View className="flex-1 gap-2">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-3 w-3/4" />
      </View>
    </View>
  );
}
