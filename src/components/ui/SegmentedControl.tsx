import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Icon, type IconName } from "@/components/icons/Icon";
import { spring } from "@/theme/motion";
import { useGlow, useMaterial, useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";

export interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** One of two to four. More than that is a list. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  const reduced = useReducedMotion();
  const glow = useGlow();
  const material = useMaterial();
  const { palette } = useTheme();
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  // Counted in its own widths, so it is in the right place from the first
  // frame. The words on it can't be read anywhere else.
  const at = useSharedValue(index);
  useEffect(() => {
    at.set(reduced ? index : withSpring(index, spring.firm));
  }, [index, reduced, at]);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: `${at.get() * 100}%` }] }));

  if (material) {
    // A connected button group: what is chosen is round and filled.
    return (
      <View accessibilityRole="tablist" className={cn("min-h-[48px] flex-row items-stretch gap-0.5", className)}>
        {options.map((opt, i) => {
          const selected = opt.value === value;
          const left = selected || i === 0 ? 24 : 8;
          const right = selected || i === options.length - 1 ? 24 : 8;
          return (
            <AnimatedPressable
              key={opt.value}
              accessibilityRole="tab"
              accessibilityLabel={opt.label}
              accessibilityState={{ selected }}
              className={cn(
                "flex-1 flex-row items-center justify-center gap-1.5 overflow-hidden px-2",
                selected ? "bg-action" : "bg-sunken",
              )}
              style={{
                borderTopLeftRadius: left,
                borderBottomLeftRadius: left,
                borderTopRightRadius: right,
                borderBottomRightRadius: right,
              }}
              onPress={() => {
                if (!selected) Haptics.selectionAsync();
                onChange(opt.value);
              }}
            >
              {opt.icon ? (
                <Icon name={opt.icon} size={18} active={selected} color={selected ? palette.jobs.action.on : palette.ink} />
              ) : null}
              <AppText
                variant="captionMedium"
                maxFontSizeMultiplier={1.5}
                className={cn("shrink", selected ? "text-on-action" : "text-ink")}
                numberOfLines={1}
              >
                {opt.label}
              </AppText>
            </AnimatedPressable>
          );
        })}
      </View>
    );
  }

  return (
    <View
      accessibilityRole="tablist"
      className={cn("min-h-[48px] flex-row items-stretch rounded-md bg-sunken p-1", className)}
    >
      <View pointerEvents="none" className="absolute inset-1">
        <Animated.View
          className="h-full rounded-inner bg-brand"
          style={[{ width: `${100 / options.length}%` }, glow("lilac", 8), thumbStyle]}
        />
      </View>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <AnimatedPressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityLabel={opt.label}
            accessibilityState={{ selected }}
            hitSlop={{ top: 4, bottom: 4 }} // to the rim
            className="flex-1 flex-row items-center justify-center gap-1.5 px-1"
            onPress={() => {
              if (!selected) Haptics.selectionAsync();
              onChange(opt.value);
            }}
          >
            {opt.icon ? <Icon name={opt.icon} size={18} onPaint={selected} play={selected} /> : null}
            <AppText
              variant="captionMedium"
              maxFontSizeMultiplier={1.5}
              className={cn("shrink", selected ? "text-on-paint" : "text-ink-dim")}
              numberOfLines={1}
            >
              {opt.label}
            </AppText>
          </AnimatedPressable>
        );
      })}
    </View>
  );
}
