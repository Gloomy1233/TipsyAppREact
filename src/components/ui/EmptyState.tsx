import React from "react";
import { View } from "react-native";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { cn } from "@/utils/cn";

export interface EmptyStateProps {
  emoji?: string;
  icon?: React.ReactNode;
  title: string;
  message?: string;
  actionTitle?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  emoji,
  icon,
  title,
  message,
  actionTitle,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <View className={cn("items-center gap-3 px-8 py-14", className)}>
      {icon ?? (
        <View className="h-16 w-16 items-center justify-center rounded-full bg-brand-soft">
          <AppText style={{ fontSize: 28 }}>{emoji ?? "🪩"}</AppText>
        </View>
      )}
      <AppText variant="subheading" className="text-center">
        {title}
      </AppText>
      {message ? (
        <AppText variant="caption" className="text-center">
          {message}
        </AppText>
      ) : null}
      {actionTitle && onAction ? (
        <Button
          title={actionTitle}
          variant="ghost"
          size="sm"
          onPress={onAction}
          className="mt-2"
        />
      ) : null}
    </View>
  );
}
