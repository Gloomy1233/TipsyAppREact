import React from "react";
import { View, type ViewProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import {
  AnimatedPressable,
  type AnimatedPressableProps,
} from "./AnimatedPressable";

export interface CardProps extends ViewProps {
  className?: string;
  /** Softer, elevated look with shadow. */
  elevated?: boolean;
}

export function Card({ className, elevated, style, ...rest }: CardProps) {
  const { palette } = useTheme();
  return (
    <View
      className={cn(
        "rounded-lg border border-line bg-surface",
        elevated && "bg-elevated",
        className,
      )}
      style={[
        elevated && {
          shadowColor: palette.shadow,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: palette.isDark ? 0.5 : 0.1,
          shadowRadius: 20,
          elevation: 6,
        },
        style,
      ]}
      {...rest}
    />
  );
}

export interface PressableCardProps extends AnimatedPressableProps {
  elevated?: boolean;
}

export function PressableCard({
  className,
  elevated,
  style,
  ...rest
}: PressableCardProps) {
  const { palette } = useTheme();
  return (
    <AnimatedPressable
      pressScale={0.98}
      className={cn(
        "rounded-lg border border-line bg-surface",
        elevated && "bg-elevated",
        className,
      )}
      style={[
        elevated
          ? {
              shadowColor: palette.shadow,
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: palette.isDark ? 0.5 : 0.1,
              shadowRadius: 20,
              elevation: 6,
            }
          : null,
        style,
      ]}
      {...rest}
    />
  );
}
