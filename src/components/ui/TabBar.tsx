import React from "react";
import { View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/icons/Icon";
import { useGlow, useMaterial, useShadow, useTheme } from "@/theme/ThemeProvider";
import { duration } from "@/theme/motion";
import { cn } from "@/utils/cn";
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

/** Four places to be, and your own party in the middle. In the Material look a navigation bar with a floating button. */
export function TabBar(props: TabBarProps) {
  return useMaterial() ? <NavigationBar {...props} /> : <PaintedBar {...props} />;
}

function PaintedBar({ items, active, onSelect, onCreate }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const glow = useGlow();
  const half = Math.ceil(items.length / 2);

  const tab = ({ name, label, icon, count = 0 }: TabItem) => {
    const here = active === name;
    return (
      <AnimatedPressable
        key={name}
        accessibilityRole="tab"
        accessibilityLabel={count > 0 ? copy.tabBar.unread(label, count) : label}
        accessibilityState={{ selected: here }}
        onPress={() => onSelect(name)}
        pressScale={0.92}
        className="min-h-[60px] flex-1 items-center justify-center gap-0.5 pb-1 pt-2"
      >
        <View>
          <Icon name={icon} size={26} active={here} />
          <CountBadge count={count} className="absolute -right-3 -top-2 border-2 border-elevated" />
        </View>
        <AppText
          variant="micro"
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          className={here ? "font-sans-semibold text-ink" : "text-ink-dim"}
        >
          {label}
        </AppText>
      </AnimatedPressable>
    );
  };

  return (
    <View
      accessibilityRole="tablist"
      className="absolute inset-x-0 bottom-0 border-t border-edge bg-elevated"
      // Some phones say nothing is in the way there, and then cover it.
      style={{ paddingBottom: Math.max(insets.bottom, 6) }}
    >
      <View className="flex-row items-center px-1">
        {items.slice(0, half).map(tab)}
        <AnimatedPressable
          accessibilityLabel={copy.common.hostAParty}
          onPress={onCreate}
          haptic="medium"
          pressScale={0.92}
          hitSlop={4}
          className="mx-1.5 h-[46px] w-[58px] items-center justify-center rounded-pill bg-action"
          style={glow("coral", 10)}
        >
          <Icon name="plus" size={26} strokeWidth={2.6} onPaint />
        </AnimatedPressable>
        {items.slice(half).map(tab)}
      </View>
    </View>
  );
}

/** How high Material's bar is, without what the phone keeps for itself. */
const NAV_HEIGHT = 72;

function NavigationBar({ items, active, onSelect, onCreate }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const shadow = useShadow();
  const bottom = Math.max(insets.bottom, 6);
  return (
    <>
      {/* Material floats one button, for the main thing to do on a page. On the map and in chats that is something else. */}
      {active === "explore" || active === "chats" ? null : (
        <AnimatedPressable
          accessibilityLabel={copy.common.hostAParty}
          onPress={onCreate}
          haptic="medium"
          className="absolute right-4 h-14 w-14 items-center justify-center overflow-hidden rounded-lg bg-action-soft"
          style={[shadow, { elevation: 6, bottom: NAV_HEIGHT + bottom + 16 }]}
        >
          <Icon name="plus" size={24} color={palette.ink} />
        </AnimatedPressable>
      )}
      <View
        accessibilityRole="tablist"
        className="absolute inset-x-0 bottom-0 flex-row bg-surface"
        style={{ paddingBottom: bottom }}
      >
        {items.map(({ name, label, icon, count = 0 }) => {
          const here = active === name;
          return (
            <AnimatedPressable
              key={name}
              accessibilityRole="tab"
              accessibilityLabel={count > 0 ? copy.tabBar.unread(label, count) : label}
              accessibilityState={{ selected: here }}
              onPress={() => onSelect(name)}
              android_ripple={null}
              className="flex-1 items-center justify-center gap-1"
              style={{ height: NAV_HEIGHT }}
            >
              <View className="h-8 w-16 items-center justify-center">
                {/* Its own view: Android forgets the corners of one that only later gets a color. */}
                {here ? <Animated.View entering={ZoomIn.duration(duration.quick)} className="absolute inset-0 rounded-full bg-brand" /> : null}
                <Icon name={icon} size={24} active={here} />
                <CountBadge count={count} className="absolute right-2 top-0" />
              </View>
              <AppText
                variant="micro"
                maxFontSizeMultiplier={1.3}
                numberOfLines={1}
                className={here ? "text-ink" : "text-ink-dim"}
              >
                {label}
              </AppText>
            </AnimatedPressable>
          );
        })}
      </View>
    </>
  );
}
