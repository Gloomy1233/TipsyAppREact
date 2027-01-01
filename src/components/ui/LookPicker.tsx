import React from "react";
import { View } from "react-native";
import type { LookName } from "@/theme/palette";
import { ForceTheme, useGlow, useTheme } from "@/theme/ThemeProvider";
import { Icon, type IconName } from "@/components/icons/Icon";
import { cn } from "@/utils/cn";
import { AnimatedPressable } from "./AnimatedPressable";
import { AppText } from "./AppText";
import { copy } from "@/copy";

export const LOOKS: { look: LookName; name: string; words: string; icon: IconName }[] = [
  { look: "pastel", name: "Pastel", words: copy.lookPicker.softPaintWarmRooms, icon: "brush" },
  { look: "neon", name: "Neon", words: copy.lookPicker.crispSignsThatGlow, icon: "neon" },
  { look: "material", name: "Material", words: copy.lookPicker.cleanAndFamiliar, icon: "material" },
];

/** A small party card in one look, so you choose with your eyes. */
function Sample({ selected, name, words, icon, tall }: { selected: boolean; name: string; words: string; icon: IconName; tall: boolean }) {
  const { palette } = useTheme();
  const glow = useGlow();
  return (
    <View className="flex-row items-center gap-4 p-3.5">
      <View className="overflow-hidden rounded-lg border border-edge bg-surface" style={[{ width: tall ? 116 : 92 }, palette.lift]}>
        <View className="items-center justify-center" style={{ height: tall ? 52 : 36, backgroundColor: palette.paint.rose }}>
          <Icon name="disco" size={tall ? 28 : 20} onPaint />
        </View>
        <View className="gap-1.5 p-2">
          <View className="h-1.5 w-4/5 rounded-full bg-ink" />
          <View className="h-1.5 w-1/2 rounded-full bg-line-strong" />
          <View className={cn("mt-0.5 items-center justify-center rounded-pill bg-action", tall ? "h-5" : "h-4")} style={glow("coral", 5)}>
            <View className="h-1 w-6 rounded-full bg-on-action" />
          </View>
        </View>
      </View>
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-1.5">
          <Icon name={icon} size={20} play={selected} />
          <AppText variant="heading" accessibilityRole="none">
            {name}
          </AppText>
        </View>
        <AppText variant="caption">{words}</AppText>
      </View>
      <View
        className={cn(
          "h-6 w-6 items-center justify-center rounded-full border-2",
          selected ? "border-action bg-action" : "border-line-strong",
        )}
      >
        {selected ? <Icon name="check" size={14} strokeWidth={3} paint={null} color={palette.jobs.action.on} /> : null}
      </View>
    </View>
  );
}

/** Pastel, neon or Material, each shown in its own light. Goes with day, night and auto. */
export function LookPicker({ tall = false, className }: { tall?: boolean; className?: string }) {
  const { look, setLook } = useTheme();
  return (
    <View accessibilityRole="radiogroup" className={cn("gap-3", className)}>
      {LOOKS.map((l) => {
        const selected = l.look === look;
        return (
          <AnimatedPressable
            key={l.look}
            accessibilityRole="radio"
            accessibilityLabel={`${l.name}. ${l.words}`}
            accessibilityState={{ checked: selected }}
            haptic="light"
            onPress={() => setLook(l.look)}
            className={cn("overflow-hidden rounded-lg border-2", selected ? "border-action" : "border-line")}
          >
            <ForceTheme look={l.look} style={{}}>
              <Sample {...l} selected={selected} tall={tall} />
            </ForceTheme>
          </AnimatedPressable>
        );
      })}
    </View>
  );
}
