import React from "react";
import { View } from "react-native";
import * as Haptics from "expo-haptics";
import { DISTANCE_STEPS_KM } from "@/constants/events";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";
import { cn } from "@/utils/cn";

export interface DistanceSliderProps {
  /** 0 = unlimited */
  valueKm: number;
  onChange: (km: number) => void;
  className?: string;
}

/** Discrete distance selector (5km → unlimited) with step dots. */
export function DistanceSlider({
  valueKm,
  onChange,
  className,
}: DistanceSliderProps) {
  const index = DISTANCE_STEPS_KM.indexOf(
    valueKm as (typeof DISTANCE_STEPS_KM)[number],
  );

  return (
    <View className={cn("gap-3", className)}>
      <View className="flex-row items-baseline justify-between">
        <AppText variant="label">Distance</AppText>
        <AppText variant="subheading" className="text-brand">
          {valueKm === 0 ? "Anywhere" : `Up to ${valueKm} km`}
        </AppText>
      </View>
      <View className="flex-row items-center justify-between">
        {DISTANCE_STEPS_KM.map((km, i) => {
          const active = i <= (index === -1 ? 2 : index);
          return (
            <React.Fragment key={km}>
              {i > 0 && (
                <View
                  className={cn(
                    "h-1 flex-1 rounded-full",
                    active ? "bg-brand" : "bg-sunken",
                  )}
                />
              )}
              <AnimatedPressable
                onPress={() => {
                  Haptics.selectionAsync();
                  onChange(km);
                }}
                hitSlop={10}
                className={cn(
                  "h-6 w-6 items-center justify-center rounded-full border-2",
                  active
                    ? "border-brand bg-brand"
                    : "border-line-strong bg-surface",
                )}
              >
                {km === 0 && (
                  <AppText
                    variant="micro"
                    className={active ? "text-white" : "text-ink-faint"}
                  >
                    ∞
                  </AppText>
                )}
              </AnimatedPressable>
            </React.Fragment>
          );
        })}
      </View>
      <View className="flex-row justify-between">
        {DISTANCE_STEPS_KM.map((km) => (
          <AppText key={km} variant="micro" className="w-8 text-center">
            {km === 0 ? "∞" : km}
          </AppText>
        ))}
      </View>
    </View>
  );
}
