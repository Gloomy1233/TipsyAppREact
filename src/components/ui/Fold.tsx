import React, { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, { LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { Icon, type IconName } from "@/components/icons/Icon";
import { arrive, duration, ease } from "@/theme/motion";
import { useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { AnimatedPressable } from "./AnimatedPressable";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { copy } from "@/copy";

/**
 * Something most people can leave alone. Closed it says in one line what it is
 * and how it stands, so nobody has to open it to know.
 */
export function Fold({
  icon,
  title,
  summary,
  startOpen = false,
  children,
}: {
  icon: IconName;
  title: string;
  /** What is chosen, or what it is for. */
  summary: string;
  startOpen?: boolean;
  children: React.ReactNode;
}) {
  const { palette } = useTheme();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(startOpen);
  const turn = useSharedValue(startOpen ? 1 : 0);
  useEffect(() => {
    turn.set(reduced ? Number(open) : withTiming(Number(open), { duration: duration.quick, easing: ease.out }));
  }, [open, reduced, turn]);
  const arrow = useAnimatedStyle(() => ({ transform: [{ rotate: `${90 + turn.get() * 180}deg` }] }));
  return (
    <Animated.View layout={LinearTransition.duration(duration.quick)} className={cn("overflow-hidden rounded-lg border bg-surface", open ? "border-line-strong" : "border-edge")}>
      <AnimatedPressable
        accessibilityLabel={`${title}. ${summary}`}
        accessibilityState={{ expanded: open }}
        haptic="light"
        pressScale={1}
        pressOpacity={0.6}
        onPress={() => setOpen(!open)}
        className="min-h-[64px] flex-row items-center gap-3.5 px-4 py-3"
      >
        <Icon name={icon} size={24} play={open} />
        <View className="flex-1">
          <AppText variant="bodyMedium">{title}</AppText>
          <AppText variant="caption" numberOfLines={open ? undefined : 2}>
            {summary}
          </AppText>
        </View>
        <Animated.View style={arrow}>
          <Icon name="forward" size={18} color={palette.inkFaint} />
        </Animated.View>
      </AnimatedPressable>
      {open ? (
        <Animated.View entering={arrive.rise} className="gap-4 px-4 pb-4 pt-1">
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/** The first few of something, and a way to the rest. A page shouldn't need a minute of scrolling to reach its end. */
export function ShowMore<T>({
  items,
  first,
  children,
  more = copy.showMore.showAll,
  className,
}: {
  items: T[];
  first: number;
  /** Draws the ones that are shown. */
  children: (shown: T[]) => React.ReactNode;
  more?: (count: number) => string;
  className?: string;
}) {
  const [all, setAll] = useState(false);
  // One more than that isn't worth a button.
  const folds = items.length > first + 1;
  return (
    <>
      {children(folds && !all ? items.slice(0, first) : items)}
      {folds ? (
        <Button
          title={all ? copy.longText.showLess : more(items.length)}
          variant="ghost"
          size="sm"
          className={cn("self-start", className)}
          onPress={() => setAll(!all)}
        />
      ) : null}
    </>
  );
}
