import React from "react";
import { Switch, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { Icon, type IconName } from "@/components/icons/Icon";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { AnimatedPressable } from "./AnimatedPressable";
import { Loader } from "./Loader";

export interface ListRowProps {
  icon?: IconName;
  /** In place of an icon, such as a person. */
  left?: React.ReactNode;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  chevron?: boolean;
  danger?: boolean;
  disabled?: boolean;
  loading?: boolean;
  onPress?: () => void;
  /** Makes the whole row a switch. */
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
  className?: string;
}

export function ListRow({
  icon,
  left,
  title,
  subtitle,
  right,
  chevron = false,
  danger = false,
  disabled = false,
  loading = false,
  onPress,
  switchValue,
  onSwitchChange,
  className,
}: ListRowProps) {
  const { palette } = useTheme();
  const isSwitch = switchValue !== undefined;

  const body = (
    <View className={cn("min-h-[56px] flex-row items-center gap-3.5 px-4 py-3", className)}>
      {left ??
        (icon ? (
          <Icon
            name={icon}
            size={24}
            color={danger ? palette.danger : undefined}
            paint={danger ? null : undefined}
          />
        ) : null)}
      <View className="flex-1">
        <AppText variant="bodyMedium" className={danger ? "text-danger" : undefined} numberOfLines={2}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" numberOfLines={3}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {loading ? (
        <Loader size={16} />
      ) : isSwitch ? (
        // The row is what you tap and what is read out. This shows how it stands.
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <Switch
            value={switchValue}
            trackColor={{ false: palette.lineStrong, true: palette.paint.pistachio }}
            thumbColor={switchValue ? palette.onPaint : palette.isDark ? palette.ink : palette.surface}
          />
        </View>
      ) : (
        right
      )}
      {chevron ? <Icon name="forward" size={18} color={palette.inkFaint} /> : null}
    </View>
  );

  if (!onPress && !isSwitch) return body;
  return (
    <AnimatedPressable
      accessibilityRole={isSwitch ? "switch" : "button"}
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      accessibilityState={{ disabled: disabled || loading, busy: loading, ...(isSwitch && { checked: switchValue }) }}
      disabled={disabled || loading}
      isStatus={loading}
      haptic={isSwitch ? "light" : false}
      onPress={isSwitch ? () => onSwitchChange?.(!switchValue) : onPress}
      // Wide things dim. If they shrank, the whole screen would seem to.
      pressScale={1}
      pressOpacity={0.6}
    >
      {body}
    </AnimatedPressable>
  );
}
