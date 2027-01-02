import React from "react";
import { View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Badge } from "@/components/ui";
import { cn } from "@/utils/cn";

export interface Choice<T extends string> {
  value: T;
  icon: IconName;
  title: string;
  /** What it means for people, in one or two plain sentences. */
  how: string;
  /** Who it is best for. At most one of them has this. */
  tip?: string;
}

/** One of a few, where each needs a sentence to be understood. Short ones are a `SegmentedControl`. */
export function Choices<T extends string>({ options, value, onChange }: { options: Choice<T>[]; value: T; onChange: (value: T) => void }) {
  return (
    <View accessibilityRole="radiogroup" className="gap-2.5">
      {options.map((option) => {
        const on = option.value === value;
        return (
          <AnimatedPressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={`${option.title}. ${option.how}`}
            accessibilityState={{ checked: on }}
            haptic="light"
            onPress={() => {
              if (!on) onChange(option.value);
            }}
            className={cn("flex-row items-center gap-3.5 rounded-lg border-2 px-4 py-3", on ? "border-brand bg-brand-soft" : "border-line bg-surface")}
          >
            <Icon name={option.icon} size={30} play={on} />
            <View className="flex-1 gap-0.5">
              <AppText variant="subheading">{option.title}</AppText>
              <AppText variant="caption" className={on ? "text-ink" : undefined}>
                {option.how}
              </AppText>
              {option.tip ? <Badge label={option.tip} tone="success" className="mt-1" /> : null}
            </View>
            {on ? <Icon name="check" size={22} /> : null}
          </AnimatedPressable>
        );
      })}
    </View>
  );
}

/** What happens, one thing after the other. Numbers, because the order matters. `across`: side by side, where a line would get too long to read. */
export function Steps({ steps, across = false, className }: { steps: string[]; across?: boolean; className?: string }) {
  return (
    <View className={cn(across ? "flex-row gap-6" : "gap-3", className)}>
      {steps.map((step, i) => (
        <View key={step} className={cn("flex-row items-start gap-3", across && "flex-1")}>
          <View className="h-6 w-6 items-center justify-center rounded-full bg-brand">
            <AppText variant="micro" maxFontSizeMultiplier={1.2} className="font-sans-semibold text-on-paint">
              {i + 1}
            </AppText>
          </View>
          <AppText variant="caption" className="flex-1 pt-0.5 text-ink">
            {step}
          </AppText>
        </View>
      ))}
    </View>
  );
}
