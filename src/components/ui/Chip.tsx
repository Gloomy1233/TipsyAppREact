import React from "react";
import { View } from "react-native";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";

export interface ChipProps {
  label: string;
  emoji?: string;
  icon?: React.ReactNode;
  selected?: boolean;
  onPress?: () => void;
  size?: "sm" | "md";
  className?: string;
}

export function Chip({
  label,
  emoji,
  icon,
  selected = false,
  onPress,
  size = "md",
  className,
}: ChipProps) {
  const inner = (
    <View
      className={cn(
        "flex-row items-center gap-1.5 rounded-full border",
        size === "md" ? "h-10 px-4" : "h-8 px-3",
        selected
          ? "bg-brand border-brand"
          : "bg-surface border-line-strong",
        className,
      )}
    >
      {icon}
      {emoji ? (
        <AppText style={{ fontSize: size === "md" ? 14 : 12 }}>{emoji}</AppText>
      ) : null}
      <AppText
        variant={size === "md" ? "captionMedium" : "micro"}
        className={selected ? "text-white" : "text-ink-dim"}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </View>
  );

  if (!onPress) return inner;
  return (
    <AnimatedPressable onPress={onPress} pressScale={0.94} haptic="light">
      {inner}
    </AnimatedPressable>
  );
}
