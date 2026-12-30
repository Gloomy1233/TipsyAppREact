import React from "react";
import { View } from "react-native";
import { Door } from "@/components/door/Door";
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

/** Nobody home: a dark door with a sign that says what would be here, and the way on. */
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
      <Door
        state="dark"
        paint="lilac"
        size={72}
        sign={<Icon name={icon} size={30} color={palette.ink} paint={null} />}
        style={{ marginBottom: 4 }}
      />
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
