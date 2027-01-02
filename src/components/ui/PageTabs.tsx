import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Icon, type IconName } from "@/components/icons/Icon";
import { spring } from "@/theme/motion";
import { useGlow, useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { AnimatedPressable } from "./AnimatedPressable";
import { AppText } from "./AppText";

export interface PageTabsProps<T extends string> {
  /** Without an icon there is room for a number in the label. */
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * The parts of one page. Large, from edge to edge, with a thick line under the
 * one you're on. To choose a setting or narrow a list: `SegmentedControl`.
 */
export function PageTabs<T extends string>({ options, value, onChange, className }: PageTabsProps<T>) {
  const reduced = useReducedMotion();
  const glow = useGlow();
  const { palette } = useTheme();
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const at = useSharedValue(index);
  useEffect(() => {
    at.set(reduced ? index : withSpring(index, spring.pop));
  }, [index, reduced, at]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: `${at.get() * 100}%` }] }));
  return (
    <View accessibilityRole="tablist" className={cn("flex-row border-b border-line px-3", className)}>
      {options.map(({ value: v, label, icon }) => {
        const selected = v === value;
        return (
          <AnimatedPressable
            key={v}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            pressScale={0.94}
            className="min-h-[64px] flex-1 flex-row items-center justify-center gap-2 px-1"
            onPress={() => {
              if (!selected) Haptics.selectionAsync();
              onChange(v);
            }}
          >
            {icon ? <Icon name={icon} size={22} active={selected} color={selected ? palette.action : palette.inkDim} /> : null}
            <AppText
              variant="bodySemibold"
              maxFontSizeMultiplier={1.4}
              numberOfLines={1}
              className={cn("shrink", selected ? "text-ink" : "text-ink-dim")}
            >
              {label}
            </AppText>
          </AnimatedPressable>
        );
      })}
      <View pointerEvents="none" className="absolute inset-x-3 bottom-0">
        <Animated.View className="items-center" style={[{ width: `${100 / options.length}%` }, line]}>
          <View className="h-[5px] w-16 rounded-t-full bg-action" style={glow("coral", 8)} />
        </Animated.View>
      </View>
    </View>
  );
}
