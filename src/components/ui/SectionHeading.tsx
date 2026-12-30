import React from "react";
import { View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { cn } from "@/utils/cn";
import { AnimatedPressable } from "./AnimatedPressable";
import { AppText } from "./AppText";

export interface SectionHeadingProps {
  title: string;
  icon?: IconName;
  /** The way to the rest of it. */
  action?: string;
  onAction?: () => void;
  className?: string;
}

/** Over a group of things on a page, with a way to all of them. */
export function SectionHeading({ title, icon, action, onAction, className }: SectionHeadingProps) {
  return (
    <View className={cn("flex-row items-center gap-2", className)}>
      {icon ? <Icon name={icon} size={24} playOnMount /> : null}
      <AppText variant="heading" className="flex-1">
        {title}
      </AppText>
      {action && onAction ? (
        <AnimatedPressable accessibilityLabel={action} hitSlop={14} onPress={onAction}>
          <AppText variant="captionMedium" className="text-brand">
            {action}
          </AppText>
        </AnimatedPressable>
      ) : null}
    </View>
  );
}
