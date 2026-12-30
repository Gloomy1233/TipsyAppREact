import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { arch } from "@/components/door/Door";
import { Icon, type IconName } from "@/components/icons/Icon";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";
import { CountBadge } from "./IconButton";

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

/** The ground floor: four places to be, and the door to your own party in the middle. */
export function TabBar({ items, active, onSelect, onCreate }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const half = Math.ceil(items.length / 2);

  const tab = ({ name, label, icon, count = 0 }: TabItem) => {
    const here = active === name;
    return (
      <AnimatedPressable
        key={name}
        accessibilityRole="tab"
        accessibilityLabel={count > 0 ? `${label}, ${count} unread` : label}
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
      style={{ paddingBottom: insets.bottom }}
    >
      <View className="flex-row items-end px-1">
        {items.slice(0, half).map(tab)}
        <AnimatedPressable
          accessibilityLabel="Host a party"
          onPress={onCreate}
          haptic="medium"
          pressScale={0.92}
          className="mx-1 items-center justify-center bg-action pt-2"
          style={[arch(56, 0), { width: 56, height: 74, marginTop: -16 }]}
        >
          <Icon name="plus" size={28} strokeWidth={2.5} onPaint />
          <View
            className="absolute rounded-full"
            style={{ right: 7, bottom: 22, width: 5, height: 5, backgroundColor: palette.onPaint }}
          />
        </AnimatedPressable>
        {items.slice(half).map(tab)}
      </View>
    </View>
  );
}
