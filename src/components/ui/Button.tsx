import React from "react";
import { ActivityIndicator, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import {
  AnimatedPressable,
  type AnimatedPressableProps,
} from "./AnimatedPressable";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "glass" | "live";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends Omit<AnimatedPressableProps, "children"> {
  title: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  fullWidth?: boolean;
}

const sizeClass: Record<Size, string> = {
  sm: "h-9 px-4 rounded-full",
  md: "h-12 px-6 rounded-full",
  lg: "h-14 px-7 rounded-full",
};

const textSize: Record<Size, string> = {
  sm: "text-[13px]",
  md: "text-[15px]",
  lg: "text-[16px]",
};

export function Button({
  title,
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  iconRight,
  fullWidth,
  disabled,
  className,
  ...rest
}: ButtonProps) {
  const { palette } = useTheme();
  const isDisabled = disabled || loading;

  const content = (
    <View className="flex-row items-center justify-center gap-2">
      {loading ? (
        <ActivityIndicator
          size="small"
          color={
            variant === "primary" || variant === "danger" || variant === "live"
              ? "#FFFFFF"
              : palette.brand
          }
        />
      ) : (
        icon
      )}
      <AppText
        variant="bodySemibold"
        className={cn(
          textSize[size],
          variant === "primary" || variant === "danger" || variant === "live"
            ? "text-white"
            : variant === "secondary"
              ? "text-ink"
              : variant === "glass"
                ? "text-white"
                : "text-brand",
        )}
        numberOfLines={1}
      >
        {title}
      </AppText>
      {!loading && iconRight}
    </View>
  );

  const base = cn(
    sizeClass[size],
    "items-center justify-center overflow-hidden",
    fullWidth && "w-full self-stretch",
    isDisabled && "opacity-50",
    className,
  );

  if (variant === "primary") {
    return (
      <AnimatedPressable
        disabled={isDisabled}
        haptic="light"
        className={base}
        {...rest}
      >
        <LinearGradient
          colors={palette.gradientBrand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="absolute inset-0"
        />
        {content}
      </AnimatedPressable>
    );
  }

  if (variant === "live") {
    return (
      <AnimatedPressable
        disabled={isDisabled}
        haptic="medium"
        className={base}
        {...rest}
      >
        <LinearGradient
          colors={[palette.live, palette.accent]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="absolute inset-0"
        />
        {content}
      </AnimatedPressable>
    );
  }

  return (
    <AnimatedPressable
      disabled={isDisabled}
      haptic="light"
      className={cn(
        base,
        variant === "secondary" && "bg-surface border border-line-strong",
        variant === "ghost" && "bg-brand-soft",
        variant === "glass" && "bg-white/15 border border-white/25",
        variant === "danger" && "bg-danger",
      )}
      {...rest}
    >
      {content}
    </AnimatedPressable>
  );
}
