import React from "react";
import { View, type ViewProps } from "react-native";
import { useShadow } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";

export interface CardProps extends ViewProps {
  className?: string;
  /** Lies above the page, with a shadow. Only for what really floats. */
  elevated?: boolean;
}

/** Things that belong together. Not for a single line of text. */
export function Card({ className, elevated, style, ...rest }: CardProps) {
  const shadow = useShadow();
  return (
    <View
      className={cn("rounded-lg border border-line bg-surface", elevated && "bg-elevated", className)}
      style={[elevated && shadow, style]}
      {...rest}
    />
  );
}
