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
import { AppText } from "./AppText";

type Tone =
  | "brand"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "live"
  | "neutral";

const toneClass: Record<Tone, { bg: string; text: string }> = {
  brand: { bg: "bg-brand-soft", text: "text-brand" },
  accent: { bg: "bg-accent-soft", text: "text-accent" },
  success: { bg: "bg-success-soft", text: "text-success" },
  warning: { bg: "bg-warning-soft", text: "text-warning" },
  danger: { bg: "bg-danger-soft", text: "text-danger" },
  info: { bg: "bg-info-soft", text: "text-info" },
  live: { bg: "bg-live", text: "text-white" },
  neutral: { bg: "bg-sunken", text: "text-ink-dim" },
};

export interface BadgeProps {
  label: string;
  tone?: Tone;
  /** Pulsing dot (used by the live badge). */
  dot?: boolean;
  className?: string;
}

function PulsingDot({ className }: { className?: string }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.6, { duration: 600 }),
        withTiming(1, { duration: 600 }),
      ),
      -1,
    );
  }, [scale]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    <Animated.View
      className={cn("h-1.5 w-1.5 rounded-full bg-white", className)}
      style={style}
    />
  );
}

export function Badge({ label, tone = "neutral", dot, className }: BadgeProps) {
  const t = toneClass[tone];
  return (
    <View
      className={cn(
        "flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-1",
        t.bg,
        className,
      )}
    >
      {dot && <PulsingDot />}
      <AppText
        variant="micro"
        className={cn("font-sans-semibold uppercase tracking-[0.8px]", t.text)}
      >
        {label}
      </AppText>
    </View>
  );
}
