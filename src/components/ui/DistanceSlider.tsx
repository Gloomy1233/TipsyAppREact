import React from "react";
import { View } from "react-native";
import * as Haptics from "expo-haptics";
import { DISTANCE_STEPS_KM } from "@/constants/events";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";

export interface DistanceSliderProps {
  /** 0 = unlimited */
  valueKm: number;
  onChange: (km: number) => void;
  className?: string;
}

const words = (km: number) => (km === 0 ? copy.distanceSlider.anywhere : copy.distanceSlider.upToKm(km));

/** How far to go: a street with a stop at every distance. */
export function DistanceSlider({ valueKm, onChange, className }: DistanceSliderProps) {
  const at = Math.max(0, DISTANCE_STEPS_KM.indexOf(valueKm as (typeof DISTANCE_STEPS_KM)[number]));
  return (
    <View className={cn("gap-2", className)}>
      <View className="flex-row flex-wrap items-baseline justify-between">
        <AppText variant="label">{copy.distanceSlider.distance}</AppText>
        <AppText variant="subheading">{words(valueKm)}</AppText>
      </View>
      <View accessibilityRole="radiogroup" className="flex-row">
        {DISTANCE_STEPS_KM.map((km, i) => (
          <AnimatedPressable
            key={km}
            accessibilityRole="radio"
            accessibilityLabel={words(km)}
            accessibilityState={{ checked: i === at }}
            className="min-h-[48px] flex-1 items-center gap-1 pt-2"
            onPress={() => {
              if (i !== at) Haptics.selectionAsync();
              onChange(km);
            }}
          >
            {/* The street, from this stop to the one before and the one after. */}
            {i > 0 && (
              <View className={cn("absolute left-0 right-1/2 top-[17px] h-1", i <= at ? "bg-brand-mark" : "bg-sunken")} />
            )}
            {i < DISTANCE_STEPS_KM.length - 1 && (
              <View className={cn("absolute left-1/2 right-0 top-[17px] h-1", i < at ? "bg-brand-mark" : "bg-sunken")} />
            )}
            <View
              className={cn(
                "h-[22px] w-[22px] rounded-full border-2",
                i === at ? "border-ink bg-brand-mark" : i < at ? "border-brand bg-brand-mark" : "border-line-strong bg-surface",
              )}
            />
            <AppText variant="micro" maxFontSizeMultiplier={1.4} className={i === at ? "text-ink" : "text-ink-dim"}>
              {km === 0 ? copy.distanceSlider.any : km}
            </AppText>
          </AnimatedPressable>
        ))}
      </View>
    </View>
  );
}
