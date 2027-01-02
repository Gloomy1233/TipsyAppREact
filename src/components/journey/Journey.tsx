import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { Icon, type IconName } from "@/components/icons/Icon";
import { AppText } from "@/components/ui/AppText";
import { copy } from "@/copy";
import { duration, spring } from "@/theme/motion";
import { useGlow, useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { STOPS, stopsPassed, type Stage, type Stop } from "@/utils/journey";

const ICONS: Record<Stop, IconName> = { ask: "send", yes: "check", address: "place", arrive: "door" };
const DOT = 38;

/** One stop. Behind you it is ticked, here it is lit, and ahead it is only an outline. */
function Dot({ icon, at }: { icon: IconName; at: "behind" | "here" | "ahead" }) {
  const { palette } = useTheme();
  const glow = useGlow();
  const reduced = useReducedMotion();
  const size = useSharedValue(1);
  useEffect(() => {
    if (at !== "ahead" && !reduced) {
      size.set(0.8);
      size.set(withSpring(1, spring.pop));
    }
  }, [at, reduced, size]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: size.get() }] }));
  return (
    <Animated.View
      className={cn(
        "items-center justify-center rounded-full",
        at === "behind" ? "bg-success" : at === "here" ? "bg-action" : "border-2 border-line-strong bg-surface",
      )}
      style={[{ width: DOT, height: DOT }, at === "here" && glow("coral", 8), pop]}
    >
      <Icon
        name={at === "behind" ? "check" : icon}
        size={20}
        paint={null}
        strokeWidth={2.4}
        color={at === "behind" ? palette.onPaint : at === "here" ? palette.jobs.action.on : palette.inkFaint}
      />
    </Animated.View>
  );
}

/** The line between two stops. It fills as the first one is passed. */
function Line({ done }: { done: boolean }) {
  const reduced = useReducedMotion();
  const full = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    full.set(reduced ? (done ? 1 : 0) : withTiming(done ? 1 : 0, { duration: duration.door }));
  }, [done, reduced, full]);
  const fill = useAnimatedStyle(() => ({ width: `${full.get() * 100}%` }));
  return (
    <View className="h-[3px] overflow-hidden rounded-full bg-line-strong">
      <Animated.View className="h-full bg-success" style={fill} />
    </View>
  );
}

/**
 * The way to a party in four stops, and under it the one thing to do now. The
 * same picture from the first look to the street door, so nobody has to
 * remember how this works.
 */
export function Journey({ stage, now, aside, children }: { stage: Stage; /** What to do now, in one or two sentences. */ now: string; /** Small and quiet, such as whether the host has seen it. */ aside?: React.ReactNode; /** The button for it, if there is one. */ children?: React.ReactNode }) {
  const passed = stopsPassed(stage);
  return (
    <View className="gap-4 rounded-lg border border-edge bg-surface p-4">
      <View accessible accessibilityLabel={copy.journey.progress(passed, STOPS.length, stage === "waiting" ? copy.journey.waiting : passed < STOPS.length ? copy.journey.stops[STOPS[passed]!] : null)}>
        <View className="flex-row">
          {STOPS.map((stop, i) => {
            const at = i < passed ? "behind" : i === passed ? "here" : "ahead";
            // A lit tick over "You're in" would promise what the host hasn't said yet.
            const open = stage === "waiting" && at === "here";
            return (
              <View key={stop} className="flex-1 items-center gap-1.5">
                <View className="w-full flex-row items-center">
                  <View className="flex-1 pr-1.5">{i === 0 ? null : <Line done={i <= passed} />}</View>
                  <Dot icon={open ? "clock" : ICONS[stop]} at={at} />
                  <View className="flex-1 pl-1.5">{i === STOPS.length - 1 ? null : <Line done={i < passed} />}</View>
                </View>
                <AppText
                  variant="micro"
                  maxFontSizeMultiplier={1.3}
                  className={cn("text-center", at === "here" ? "font-sans-semibold text-ink" : at === "behind" ? "text-ink-dim" : "text-ink-faint")}
                >
                  {open ? copy.journey.waiting : copy.journey.stops[stop]}
                </AppText>
              </View>
            );
          })}
        </View>
      </View>
      <View className="gap-1" accessibilityLiveRegion="polite">
        <AppText variant="bodyMedium">{now}</AppText>
        {typeof aside === "string" ? <AppText variant="caption">{aside}</AppText> : aside}
      </View>
      {children}
    </View>
  );
}
