import React from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { Icon } from "@/components/icons/Icon";
import { copy } from "@/copy";
import { spring } from "@/theme/motion";
import { alpha } from "@/theme/palette";
import { useGlow, useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { AnimatedPressable } from "./AnimatedPressable";
import { AppText } from "./AppText";

/**
 * The bar at the foot, in points and not in classes: a phone's rem is smaller
 * than a browser's, and the circle and the names beside it have to line up in both.
 * `rise` is how far the circle stands out, `top` the space above the icons.
 */
export const BAR = { rise: 24, top: 8, icon: 36, gap: 4, height: 58 };
/** The bar bulges around it. */
const RIM = 5;
const CIRCLE = 60;

export interface HostButtonProps {
  /** In the bar of a phone, in a narrow side menu, or in a wide one with its name beside it. */
  place: "bar" | "rail" | "side";
  onPress: () => void;
}

/** Your own party: the one large circle among the places to be, the same in every look. */
export function HostButton({ place, onPress }: HostButtonProps) {
  const { palette } = useTheme();
  const light = useGlow()("lilac", 10);
  const reduced = useReducedMotion();
  const turn = useSharedValue(0);
  const plus = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 90}deg` }] }));

  const circle = (
    <View
      className="items-center justify-center rounded-full bg-brand"
      style={{ width: CIRCLE, height: CIRCLE, boxShadow: [`0 6px 14px ${alpha(palette.shadow, 0.38)}`, light?.boxShadow].filter(Boolean).join(", ") }}
    >
      <Animated.View style={plus}>
        <Icon name="plus" size={32} strokeWidth={2.8} paint={null} color={palette.jobs.brand.on} />
      </Animated.View>
    </View>
  );

  return (
    <AnimatedPressable
      accessibilityLabel={copy.common.hostAParty}
      onPress={onPress}
      onPressIn={() => !reduced && turn.set(withSpring(1, spring.pop))}
      onPressOut={() => turn.set(withSpring(0, spring.pop))}
      haptic="medium"
      pressScale={0.92}
      android_ripple={null}
      className={cn(place === "bar" && "flex-1 items-center", place === "rail" && "mb-5 items-center gap-1.5", place === "side" && "mb-6 h-[60px] justify-center")}
      style={place === "bar" ? { minHeight: BAR.rise + BAR.top + BAR.height } : undefined}
    >
      {place === "bar" ? (
        // It ends where the icons beside it end, so all five names stand on one line.
        <View style={{ height: BAR.rise + BAR.top + BAR.icon + BAR.gap }}>
          <View className="items-center justify-center rounded-full bg-elevated" style={{ width: CIRCLE + 2 * RIM, height: CIRCLE + 2 * RIM }}>
            {circle}
          </View>
        </View>
      ) : place === "rail" ? (
        circle
      ) : (
        <View className="h-12 flex-row items-center gap-3 rounded-full bg-brand-soft pr-4">
          {circle}
          <AppText variant="bodyMedium" className="flex-1 font-sans-semibold text-ink" numberOfLines={1}>
            {copy.common.hostAParty}
          </AppText>
        </View>
      )}
      {place === "side" ? null : (
        <AppText variant="micro" maxFontSizeMultiplier={1.3} numberOfLines={1} className="text-ink">
          {copy.tabs.host}
        </AppText>
      )}
    </AnimatedPressable>
  );
}
