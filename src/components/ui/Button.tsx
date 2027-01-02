import React from "react";
import { View } from "react-native";
import type { PaintName } from "@/theme/palette";
import { useGlow, useMaterial, useTheme } from "@/theme/ThemeProvider";
import { Icon, type IconName } from "@/components/icons/Icon";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { Loader } from "./Loader";
import {
  AnimatedPressable,
  type AnimatedPressableProps,
} from "./AnimatedPressable";

/**
 * - `primary`: the way in. One on a screen, in coral like a front door.
 * - `live`: into a party that is on now.
 * - `success`: say yes to someone. `secondary`: everything else. `ghost`: small, inside a card or an empty list.
 * - `danger`: can't be undone. `glass`: on a photo. `text`: only words, for the quiet answer in a dialog.
 */
type Variant = "primary" | "success" | "secondary" | "ghost" | "danger" | "glass" | "live" | "text";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends Omit<AnimatedPressableProps, "children"> {
  title: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: IconName;
  iconRight?: IconName;
  fullWidth?: boolean;
}

// At least this high, and higher when the text is large.
const sizeClass: Record<Size, string> = {
  sm: "min-h-[40px] px-4 py-2 rounded-pill",
  md: "min-h-[48px] px-5 py-2.5 rounded-pill",
  lg: "min-h-[56px] px-6 py-3 rounded-pill",
};
const textSize: Record<Size, string> = {
  sm: "text-[14px] leading-[19px]",
  md: "",
  lg: "text-[17px] leading-[23px]",
};
const iconSize: Record<Size, number> = { sm: 16, md: 20, lg: 22 };

const look: Record<Variant, { box: string; text: string }> = {
  primary: { box: "bg-action", text: "text-on-action" },
  live: { box: "bg-live", text: "text-on-paint" },
  success: { box: "bg-success", text: "text-on-paint" },
  secondary: { box: "bg-surface border border-line-strong", text: "text-ink" },
  ghost: { box: "bg-brand-soft", text: "text-brand" },
  danger: { box: "bg-danger", text: "text-on-danger" },
  glass: { box: "bg-black/55 border border-white/45", text: "text-white" },
  text: { box: "", text: "text-brand" },
};
/** Material: filled for the one way in, tonal and outlined for the rest. */
const materialLook: typeof look = {
  ...look,
  live: look.primary,
  success: { box: "bg-brand", text: "text-on-paint" },
  secondary: { box: "border border-line-strong", text: "text-brand" },
  ghost: { box: "bg-brand", text: "text-on-paint" },
};

/** The ones that are lit, in neon. */
const LIT: Partial<Record<Variant, PaintName>> = { primary: "coral", live: "honey", success: "pistachio" };

const OFF = { box: "bg-sunken", text: "text-ink-faint" };

export function Button({
  title,
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  iconRight,
  fullWidth,
  disabled,
  isStatus,
  className,
  style,
  ...rest
}: ButtonProps) {
  const { palette } = useTheme();
  const glow = useGlow();
  const material = useMaterial();
  // Off, the paint goes out but the words stay readable: you still need to know what you can't do yet.
  const off = !!disabled && !isStatus && variant !== "glass";
  const { box, text } = off ? OFF : (material ? materialLook : look)[variant];
  const paint = off ? undefined : LIT[variant];
  const painted = !!paint;
  const color = off
    ? palette.inkFaint
    : variant === "primary" || (material && variant === "live")
      ? palette.jobs.action.on
    : painted || (material && variant === "ghost")
      ? palette.onPaint
      : variant === "danger"
        ? palette.onDanger
        : variant === "glass"
          ? palette.onPhoto
          : variant === "text" || (material ? variant === "secondary" : variant === "ghost")
            ? palette.brand
            : palette.ink;
  const glyph = (name: IconName) => (
    <Icon
      name={name}
      size={iconSize[size]}
      onPaint={painted}
      color={color}
      paint={!off && (painted || variant === "secondary") ? undefined : null}
    />
  );

  return (
    <AnimatedPressable
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled || loading, busy: loading }}
      disabled={disabled || loading}
      // Dimming is for what has no look of its own when it's off.
      isStatus={off || isStatus || loading}
      haptic={variant === "live" ? "medium" : "light"}
      hitSlop={size === "sm" ? 4 : 0}
      className={cn(
        "items-center justify-center overflow-hidden",
        sizeClass[size],
        box,
        fullWidth && "w-full self-stretch",
        className,
      )}
      style={[paint && glow(paint, size === "sm" ? 6 : 10), style]}
      {...rest}
    >
      <View className="flex-row items-center justify-center gap-2">
        {loading ? <Loader size={iconSize[size]} color={color} /> : icon ? glyph(icon) : null}
        <AppText
          variant="bodySemibold"
          className={cn("shrink text-center", textSize[size], text)}
          numberOfLines={2}
        >
          {title}
        </AppText>
        {!loading && iconRight ? glyph(iconRight) : null}
      </View>
    </AnimatedPressable>
  );
}
