import React from "react";
import { View } from "react-native";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";

/** How far along something with several steps is. Says it in words to a screen reader. */
export function StepBar({ step, of, name, className }: { step: number; of: number; name?: string; className?: string }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={copy.stepBar.stepOf(step + 1, of, name ? `: ${name}` : "")}
      className={cn("flex-row gap-1.5", className)}
    >
      {Array.from({ length: of }, (_, i) => (
        <View key={i} className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-brand-mark" : "bg-sunken")} />
      ))}
    </View>
  );
}
