import React from "react";
import { View } from "react-native";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { IconButton } from "./IconButton";
import { copy } from "@/copy";

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** What the number means, such as a time. */
  format?: (value: number) => string;
  /** What is counted, for screen readers. */
  label?: string;
  className?: string;
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  format = String,
  label = copy.stepper.number,
  className,
}: StepperProps) {
  return (
    <View className={cn("flex-row items-center gap-1 self-start rounded-md bg-sunken p-1", className)}>
      <IconButton
        icon="minus"
        label={copy.stepper.oneLess(label)}
        size={44}
        iconSize={20}
        className="rounded-inner"
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - step))}
      />
      <AppText
        variant="heading"
        accessibilityRole="text"
        accessibilityLabel={`${label}: ${format(value)}`}
        accessibilityLiveRegion="polite"
        className="min-w-[44px] text-center"
      >
        {format(value)}
      </AppText>
      <IconButton
        icon="plus"
        label={copy.stepper.oneMore(label)}
        size={44}
        iconSize={20}
        className="rounded-inner"
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + step))}
      />
    </View>
  );
}
