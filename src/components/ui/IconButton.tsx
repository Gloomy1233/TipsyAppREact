import React from "react";
import { View } from "react-native";
import { useGlow, useTheme } from "@/theme/ThemeProvider";
import { Icon, type IconName } from "@/components/icons/Icon";
import { cn } from "@/utils/cn";
import { AnimatedPressable, type AnimatedPressableProps } from "./AnimatedPressable";
import { AppText } from "./AppText";
import { Loader } from "./Loader";
import { copy } from "@/copy";

export interface IconButtonProps extends Omit<AnimatedPressableProps, "children"> {
  icon: IconName;
  /** What it does, for people who can't see the icon. Always needed. */
  label: string;
  /** `plain` has no box, `glass` lies on a photo, `paint` is the main thing here. */
  look?: "tile" | "plain" | "glass" | "paint";
  /** How many are new, on its corner. Read out after the label. */
  count?: number;
  /** The same, for a number the label already says. */
  badge?: number;
  /** On or off, such as a like. */
  active?: boolean;
  loading?: boolean;
  size?: number;
  iconSize?: number;
}

/** A square to tap, 48 wide. Not a circle: circles are people. */
export function IconButton({
  icon,
  label,
  look = "tile",
  count = 0,
  badge = count,
  active,
  loading = false,
  size = 48,
  iconSize = 22,
  disabled,
  className,
  style,
  ...rest
}: IconButtonProps) {
  const { palette } = useTheme();
  const glow = useGlow();
  const slop = Math.max(0, (48 - size) / 2);
  return (
    <AnimatedPressable
      accessibilityLabel={count > 0 ? copy.iconButton.new(label, count) : label}
      accessibilityState={{ disabled: !!disabled || loading, busy: loading, selected: active }}
      disabled={disabled || loading}
      isStatus={loading}
      pressScale={0.9}
      haptic="light"
      hitSlop={slop}
      className={cn(
        "items-center justify-center rounded-md",
        look === "tile" && "border border-line bg-surface",
        look === "glass" && "border border-white/30 bg-black/55",
        look === "paint" && "bg-action",
        className,
      )}
      style={[{ width: size, height: size }, look === "paint" && glow("coral", 8), style]}
      {...rest}
    >
      {loading ? (
        <Loader size={iconSize * 0.8} color={look === "glass" ? palette.onPhoto : palette.ink} />
      ) : (
        <Icon
          name={icon}
          size={iconSize}
          active={active}
          onPaint={look === "paint"}
          color={look === "glass" ? palette.onPhoto : undefined}
          paint={look === "glass" ? null : undefined}
        />
      )}
      <CountBadge count={badge} className="absolute -right-1 -top-1 border-2 border-app" />
    </AnimatedPressable>
  );
}

/** How many are new. Nothing at all when none are. */
export function CountBadge({ count, className }: { count: number; className?: string }) {
  const glow = useGlow();
  if (count <= 0) return null;
  return (
    <View
      style={glow("coral", 5)}
      className={cn(
        "min-h-[20px] min-w-[20px] items-center justify-center rounded-full bg-action px-1",
        className,
      )}
    >
      <AppText
        variant="micro"
        maxFontSizeMultiplier={1.3}
        className="font-sans-semibold text-[11px] leading-[14px] text-on-paint"
      >
        {count > 99 ? "99+" : count}
      </AppText>
    </View>
  );
}
