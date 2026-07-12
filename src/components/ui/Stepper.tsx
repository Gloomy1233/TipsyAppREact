import React from "react";
import { View } from "react-native";
import { Minus, Plus } from "lucide-react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";
import { cn } from "@/utils/cn";

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  className,
}: StepperProps) {
  const { palette } = useTheme();
  const dec = () => onChange(Math.max(min, value - step));
  const inc = () => onChange(Math.min(max, value + step));

  return (
    <View
      className={cn(
        "flex-row items-center gap-4 self-start rounded-full border border-line bg-sunken p-1",
        className,
      )}
    >
      <AnimatedPressable
        onPress={dec}
        haptic="light"
        disabled={value <= min}
        className={cn(
          "h-9 w-9 items-center justify-center rounded-full bg-surface border border-line",
          value <= min && "opacity-40",
        )}
      >
        <Minus size={16} color={palette.ink} />
      </AnimatedPressable>
      <AppText variant="subheading" className="min-w-[36px] text-center">
        {value}
      </AppText>
      <AnimatedPressable
        onPress={inc}
        haptic="light"
        disabled={value >= max}
        className={cn(
          "h-9 w-9 items-center justify-center rounded-full bg-surface border border-line",
          value >= max && "opacity-40",
        )}
      >
        <Plus size={16} color={palette.ink} />
      </AnimatedPressable>
    </View>
  );
}
