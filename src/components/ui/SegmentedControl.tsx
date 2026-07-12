import React, { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";
import { cn } from "@/utils/cn";

export interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string; icon?: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const x = useSharedValue(0);
  const segW = width / options.length;

  React.useEffect(() => {
    x.value = withSpring(index * segW, { damping: 22, stiffness: 280 });
  }, [index, segW, x]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  const onLayout = (e: LayoutChangeEvent) =>
    setWidth(e.nativeEvent.layout.width - 8); // padding 4+4

  return (
    <View
      onLayout={onLayout}
      className={cn(
        "h-11 flex-row items-center rounded-full border border-line bg-sunken p-1",
        className,
      )}
    >
      {width > 0 && (
        <Animated.View
          className="absolute left-1 top-1 bottom-1 rounded-full bg-surface border border-line-strong"
          style={[{ width: segW }, thumbStyle]}
        />
      )}
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <AnimatedPressable
            key={opt.value}
            className="h-full flex-1 flex-row items-center justify-center gap-1.5"
            onPress={() => {
              Haptics.selectionAsync();
              onChange(opt.value);
            }}
          >
            {opt.icon}
            <AppText
              variant="captionMedium"
              className={selected ? "text-ink" : "text-ink-faint"}
            >
              {opt.label}
            </AppText>
          </AnimatedPressable>
        );
      })}
    </View>
  );
}
