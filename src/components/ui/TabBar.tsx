import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Icon, type IconName } from "@/components/icons/Icon";
import { useGlow, useMaterial, useTheme } from "@/theme/ThemeProvider";
import { duration, spring } from "@/theme/motion";
import { alpha } from "@/theme/palette";
import { cookie } from "@/utils/shapes";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";
import { CountBadge } from "./IconButton";
import { copy } from "@/copy";

export interface TabItem {
  name: string;
  label: string;
  icon: IconName;
  count?: number;
}

export interface TabBarProps {
  /** Two on each side of the plus. */
  items: TabItem[];
  active: string | undefined;
  onSelect: (name: string) => void;
  /** The plus: open your own. */
  onCreate: () => void;
}

const PLUS = 58;

/**
 * Four places to be, and your own party in the middle. A lit mark jumps to
 * where you are, and the icon on it jumps with it. In the Material look the
 * plus is a cookie, elsewhere a pill.
 */
export function TabBar({ items, active, onSelect, onCreate }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const glow = useGlow();
  const material = useMaterial();
  const reduced = useReducedMotion();
  const { palette } = useTheme();
  const half = Math.ceil(items.length / 2);
  const index = items.findIndex((t) => t.name === active);
  // The plus has a place of its own, and the mark passes behind it.
  const place = index < half ? index : index + 1;
  const at = useSharedValue(place);
  const turn = useSharedValue(0);
  useEffect(() => {
    at.set(reduced ? place : withSpring(place, spring.pop));
  }, [place, reduced, at]);
  const mark = useAnimatedStyle(() => ({ transform: [{ translateX: `${at.get() * 100}%` }] }));
  const plus = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 90}deg` }] }));

  const tab = ({ name, label, icon, count = 0 }: TabItem) => (
    <Tab key={name} label={label} icon={icon} count={count} here={active === name} onPress={() => onSelect(name)} />
  );

  return (
    <View
      accessibilityRole="tablist"
      className="absolute inset-x-0 -bottom-px rounded-t-xl border-x border-t border-edge bg-elevated px-2 pt-2"
      // Some phones say nothing is in the way there, and then cover it.
      style={{ paddingBottom: Math.max(insets.bottom, 6), boxShadow: `0 -4px 20px ${alpha(palette.shadow, 0.12)}` }}
    >
      <View className="flex-row items-start">
        {index >= 0 ? (
          <Animated.View pointerEvents="none" className="absolute left-0 top-0 items-center" style={[{ width: `${100 / (items.length + 1)}%` }, mark]}>
            <View className="h-9 w-[60px] rounded-full bg-action" style={glow("coral", 10)} />
          </Animated.View>
        ) : null}
        {items.slice(0, half).map(tab)}
        <View className="flex-1 items-center">
          <AnimatedPressable
            accessibilityLabel={copy.common.hostAParty}
            onPress={onCreate}
            onPressIn={() => !reduced && turn.set(withSpring(1, spring.pop))}
            onPressOut={() => turn.set(withSpring(0, spring.pop))}
            haptic="medium"
            pressScale={0.9}
            android_ripple={null}
            hitSlop={4}
            className="items-center justify-center"
            style={{ width: PLUS, height: PLUS }}
          >
            {material ? (
              <Animated.View style={[{ position: "absolute" }, plus]}>
                <Svg width={PLUS} height={PLUS} viewBox="0 0 100 100">
                  <Path d={cookie(50, 50, 50, 8, 0.16)} fill={palette.jobs.brand.fill} />
                </Svg>
              </Animated.View>
            ) : (
              <View className="absolute inset-x-0 h-[46px] rounded-pill bg-brand" />
            )}
            <Animated.View style={plus}>
              <Icon name="plus" size={28} strokeWidth={2.6} color={palette.jobs.brand.on} />
            </Animated.View>
          </AnimatedPressable>
        </View>
        {items.slice(half).map(tab)}
      </View>
    </View>
  );
}

function Tab({ label, icon, count, here, onPress }: { label: string; icon: IconName; count: number; here: boolean; onPress: () => void }) {
  const { palette } = useTheme();
  const reduced = useReducedMotion();
  const up = useSharedValue(0);
  useEffect(() => {
    if (here && !reduced) up.set(withSequence(withTiming(1, { duration: duration.press }), withSpring(0, spring.pop)));
  }, [here, reduced, up]);
  const jump = useAnimatedStyle(() => ({ transform: [{ translateY: up.get() * -7 }, { rotate: `${up.get() * -10}deg` }, { scale: 1 + up.get() * 0.15 }] }));
  return (
    <AnimatedPressable
      accessibilityRole="tab"
      accessibilityLabel={count > 0 ? copy.tabBar.unread(label, count) : label}
      accessibilityState={{ selected: here }}
      onPress={onPress}
      pressScale={0.92}
      android_ripple={null}
      className="min-h-[58px] flex-1 items-center gap-1"
    >
      <Animated.View className="h-9 items-center justify-center" style={jump}>
        <Icon name={icon} size={25} active={here} color={here ? palette.jobs.action.on : palette.inkDim} />
        <CountBadge count={count} className="absolute -right-4 -top-0.5 border-2 border-elevated" />
      </Animated.View>
      <AppText
        variant="micro"
        maxFontSizeMultiplier={1.3}
        numberOfLines={1}
        className={here ? "font-sans-semibold text-action" : "text-ink-dim"}
      >
        {label}
      </AppText>
    </AnimatedPressable>
  );
}
