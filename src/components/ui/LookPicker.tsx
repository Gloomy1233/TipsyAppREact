import React from "react";
import { View } from "react-native";
import type { LookName } from "@/theme/palette";
import { ForceTheme, useGlow, useTheme } from "@/theme/ThemeProvider";
import { Door } from "@/components/door/Door";
import { Icon, type IconName } from "@/components/icons/Icon";
import { cn } from "@/utils/cn";
import { AnimatedPressable } from "./AnimatedPressable";
import { AppText } from "./AppText";
import { copy } from "@/copy";

export const LOOKS: { look: LookName; name: string; words: string; icon: IconName }[] = [
  { look: "pastel", name: "Pastel", words: copy.lookPicker.softPaintWarmRooms, icon: "brush" },
  { look: "neon", name: "Neon", words: copy.lookPicker.crispSignsThatGlow, icon: "neon" },
];

/** A piece of the app in one look, so you choose with your eyes. */
function Sample({ selected, name, words, icon, tall }: { selected: boolean; name: string; words: string; icon: IconName; tall: boolean }) {
  const { palette } = useTheme();
  const glow = useGlow();
  return (
    <View className="flex-1 items-center gap-3 px-3 pb-4 pt-6">
      <Door
        state={selected ? "open" : "closed"}
        paint="coral"
        size={tall ? 92 : 58}
        sign={<Icon name="disco" size={tall ? 36 : 24} onPaint />}
        style={{ marginLeft: selected ? 12 : 0 }}
      />
      {tall ? (
        <View className="flex-row gap-2">
          {(["pool", "disco", "cocktail"] as const).map((n) => (
            <Icon key={n} name={n} size={26} />
          ))}
        </View>
      ) : null}
      <View className="items-center">
        <View className="flex-row items-center gap-1.5">
          <Icon name={icon} size={20} play={selected} />
          <AppText variant="heading" glow={palette.glow ? "coral" : null} accessibilityRole="none">
            {name}
          </AppText>
        </View>
        <AppText variant="caption" className="text-center">
          {words}
        </AppText>
      </View>
      {tall ? (
        <View className="h-9 w-full items-center justify-center rounded-sm bg-action" style={glow("coral", 9)}>
          <AppText variant="captionMedium" className="text-on-paint" maxFontSizeMultiplier={1.3}>
            {selected ? copy.common.youreIn : copy.lookPicker.knock}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

/** Pastel or neon, each shown in its own light. Goes with day, night and auto. */
export function LookPicker({ tall = false, className }: { tall?: boolean; className?: string }) {
  const { look, setLook } = useTheme();
  return (
    <View accessibilityRole="radiogroup" className={cn("flex-row gap-3", className)}>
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
            className={cn("flex-1 overflow-hidden rounded-xl border-[3px]", selected ? "border-brand" : "border-line")}
          >
            <ForceTheme look={l.look}>
              <Sample {...l} selected={selected} tall={tall} />
            </ForceTheme>
          </AnimatedPressable>
        );
      })}
    </View>
  );
}
