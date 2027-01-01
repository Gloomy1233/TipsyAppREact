import React from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { arrive } from "@/theme/motion";
import { cookie } from "@/utils/shapes";
import { Icon, type IconName } from "@/components/icons/Icon";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { cn } from "@/utils/cn";

export interface EmptyStateProps {
  /** The sign on the door. */
  icon?: IconName;
  title: string;
  message?: string;
  actionTitle?: string;
  onAction?: () => void;
  className?: string;
}

/** Nobody home: a sign for what would be here, and the way on. */
export function EmptyState({
  icon = "party",
  title,
  message,
  actionTitle,
  onAction,
  className,
}: EmptyStateProps) {
  const { palette } = useTheme();
  return (
    <View className={cn("items-center gap-2 px-8 py-12", className)}>
      <Animated.View entering={arrive.pop} className="mb-2 h-[104px] w-[104px] items-center justify-center">
        <Svg width={104} height={104} viewBox="0 0 100 100" style={{ position: "absolute" }}>
          <Path d={cookie(50, 50, 50, 9, 0.14)} fill={palette.wash.coral} />
        </Svg>
        <Icon name={icon} size={44} color={palette.ink} />
      </Animated.View>
      <AppText variant="heading" className="text-center">
        {title}
      </AppText>
      {message ? (
        <AppText variant="caption" className="max-w-[300px] text-center">
          {message}
        </AppText>
      ) : null}
      {actionTitle && onAction ? (
        <Button title={actionTitle} variant="ghost" onPress={onAction} className="mt-3" />
      ) : null}
    </View>
  );
}
