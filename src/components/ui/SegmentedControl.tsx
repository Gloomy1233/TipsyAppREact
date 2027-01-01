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
import { alpha } from "@/theme/palette";
import { useGlow, useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";

export interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * One of two to four. More than that is a list. One round track with one round
 * mark that slides to what is chosen: every choice has the same shape, in every look.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  const reduced = useReducedMotion();
  const glow = useGlow();
  const { palette } = useTheme();
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  // Counted in its own widths, so it is in the right place from the first
  // frame. The words on it can't be read anywhere else.
  const at = useSharedValue(index);
  useEffect(() => {
    at.set(reduced ? index : withSpring(index, spring.settle));
  }, [index, reduced, at]);
  const mark = useAnimatedStyle(() => ({ transform: [{ translateX: `${at.get() * 100}%` }] }));

  return (
    <View
      accessibilityRole="tablist"
      className={cn("min-h-[52px] flex-row items-stretch rounded-full border border-edge bg-sunken p-1", className)}
    >
      <View pointerEvents="none" className="absolute inset-1">
        <Animated.View
          className="h-full rounded-full bg-brand"
          style={[
            { width: `${100 / options.length}%`, boxShadow: `0 2px 8px ${alpha(palette.shadow, 0.18)}` },
            glow("lilac", 8),
            mark,
          ]}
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
            android_ripple={null}
            className="flex-1 flex-row items-center justify-center gap-2 rounded-full px-2"
            onPress={() => {
              if (!selected) Haptics.selectionAsync();
              onChange(opt.value);
            }}
          >
            {opt.icon ? (
              <Icon
                name={opt.icon}
                size={18}
                active={selected}
                onPaint={selected}
                play={selected}
                color={selected ? palette.onPaint : palette.inkDim}
              />
            ) : null}
            <AppText
              variant="captionMedium"
              maxFontSizeMultiplier={1.5}
              className={cn("shrink", selected ? "font-sans-semibold text-on-paint" : "text-ink-dim")}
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
