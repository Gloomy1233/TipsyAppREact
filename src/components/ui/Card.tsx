import React from "react";
import { View, type ViewProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";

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
