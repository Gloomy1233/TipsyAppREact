import React from "react";
import { Icon, type IconName } from "@/components/icons/Icon";
import { useGlow } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";

export interface ChipProps {
  label: string;
  icon?: IconName;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
  /** When the words alone don't say what it does. */
  accessibilityLabel?: string;
}

/** Something to pick, one or several. What can't be tapped is a `Fact`, not a chip. */
export function Chip({
  label,
  icon,
  selected = false,
  onPress,
  disabled,
  size = "md",
  className,
  accessibilityLabel = label,
}: ChipProps) {
  const glow = useGlow();
  return (
    <AnimatedPressable
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      pressScale={0.95}
      haptic="light"
      hitSlop={size === "md" ? 2 : 5}
      style={selected ? glow("lilac", 7) : undefined}
      className={cn(
        "flex-row items-center gap-2 rounded-sm border",
        size === "md" ? "min-h-[44px] px-4 py-2" : "min-h-[38px] px-3 py-1.5",
        selected ? "border-brand bg-brand" : "border-line-strong bg-surface",
        className,
      )}
    >
      {icon ? (
        <Icon name={icon} size={size === "md" ? 20 : 18} onPaint={selected} play={selected} />
      ) : null}
      <AppText
        variant="captionMedium"
        className={cn("shrink", selected ? "text-on-paint" : "text-ink")}
        numberOfLines={2}
      >
        {label}
      </AppText>
    </AnimatedPressable>
  );
}
