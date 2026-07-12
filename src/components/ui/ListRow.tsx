import React from "react";
import { Switch, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";
import { cn } from "@/utils/cn";

export interface ListRowProps {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  chevron?: boolean;
  danger?: boolean;
  onPress?: () => void;
  /** Renders a Switch bound to these props. */
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
  className?: string;
}

export function ListRow({
  icon,
  title,
  subtitle,
  right,
  chevron = false,
  danger = false,
  onPress,
  switchValue,
  onSwitchChange,
  className,
}: ListRowProps) {
  const { palette } = useTheme();

  const body = (
    <View
      className={cn(
        "flex-row items-center gap-3 px-4 py-3.5",
        className,
      )}
    >
      {icon ? (
        <View
          className={cn(
            "h-9 w-9 items-center justify-center rounded-full",
            danger ? "bg-danger-soft" : "bg-brand-soft",
          )}
        >
          {icon}
        </View>
      ) : null}
      <View className="flex-1">
        <AppText
          variant="bodyMedium"
          className={danger ? "text-danger" : undefined}
          numberOfLines={1}
        >
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {switchValue !== undefined ? (
        <Switch
          value={switchValue}
          onValueChange={onSwitchChange}
          trackColor={{ false: palette.sunken, true: palette.brand }}
          thumbColor="#FFFFFF"
        />
      ) : (
        right
      )}
      {chevron && <ChevronRight size={18} color={palette.inkFaint} />}
    </View>
  );

  if (!onPress) return body;
  return (
    <AnimatedPressable onPress={onPress} pressScale={0.985}>
      {body}
    </AnimatedPressable>
  );
}
