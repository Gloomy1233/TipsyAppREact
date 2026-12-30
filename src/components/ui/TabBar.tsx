import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { arch } from "@/components/door/Door";
import { Icon, type IconName } from "@/components/icons/Icon";
import { useGlow, useShadow, useTheme } from "@/theme/ThemeProvider";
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
  /** Two on each side of the door. */
  items: TabItem[];
  active: string | undefined;
  onSelect: (name: string) => void;
  /** The door in the middle: open your own. */
  onCreate: () => void;
}

/** The door in the middle. It stands on the bar and a head above it. */
const FRONT = { width: 58, height: 72 };

/** The ground floor: four places to be, and the door to your own party in the middle. */
export function TabBar({ items, active, onSelect, onCreate }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const shadow = useShadow();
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
      className="absolute inset-x-0 bottom-0 border-t border-line bg-elevated"
      // Some phones say nothing is in the way there, and then cover it.
      style={{ paddingBottom: Math.max(insets.bottom, 6) }}
    >
      <View className="flex-row items-end px-1">
        {items.slice(0, half).map(tab)}
        <AnimatedPressable
          accessibilityLabel={copy.common.hostAParty}
          onPress={onCreate}
          haptic="medium"
          pressScale={0.92}
          className="items-center px-1 pb-1.5"
          style={{ marginTop: -26 }}
        >
          {/* Its own front, not a hole in the bar: a lit frame, the leaf in it, and a step to stand on. */}
          <View
            className="items-center justify-end bg-honey"
            style={[
              arch(FRONT.width, 3),
              { width: FRONT.width, height: FRONT.height, padding: 3, paddingBottom: 0 },
              palette.glow ? glow("coral", 12) : { ...shadow, shadowOffset: { width: 0, height: 4 }, shadowRadius: 10 },
            ]}
          >
            <View
              className="w-full flex-1 items-center justify-center bg-action pt-1.5"
              style={arch(FRONT.width - 6, 0)}
            >
              <Icon name="plus" size={28} strokeWidth={2.6} onPaint />
              <View
                className="absolute rounded-full bg-on-paint"
                style={{ right: 7, bottom: 20, width: 5, height: 5 }}
              />
            </View>
          </View>
          <View className="rounded-[2px] bg-ink" style={{ width: FRONT.width + 12, height: 4 }} />
        </AnimatedPressable>
        {items.slice(half).map(tab)}
      </View>
    </View>
  );
}
