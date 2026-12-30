import React from "react";
import { Text, type TextProps } from "react-native";
import type { PaintName } from "@/theme/palette";
import { useTextGlow } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";

type Variant =
  | "hero" // the name of a party, on its own page
  | "title" // the name of a screen
  | "heading" // a section
  | "subheading"
  | "body"
  | "bodyMedium"
  | "bodySemibold"
  | "caption"
  | "captionMedium"
  | "micro"
  | "label"; // above a field or a group

const variantClass: Record<Variant, string> = {
  hero: "font-display text-[46px] leading-[46px] text-ink",
  title: "font-display text-[36px] leading-[38px] text-ink",
  heading: "font-display text-[26px] leading-[29px] text-ink",
  subheading: "font-sans-semibold text-[17px] leading-[23px] text-ink",
  body: "font-sans text-[16px] leading-[23px] text-ink",
  bodyMedium: "font-sans-medium text-[16px] leading-[23px] text-ink",
  bodySemibold: "font-sans-semibold text-[16px] leading-[23px] text-ink",
  caption: "font-sans text-[14px] leading-[19px] text-ink-dim",
  captionMedium: "font-sans-medium text-[14px] leading-[19px] text-ink-dim",
  micro: "font-sans-medium text-[12px] leading-[16px] text-ink-faint",
  label: "font-sans-medium text-[14px] leading-[19px] text-ink-dim",
};

/** Poster type is large already. Up to here it grows with the phone's text size, the rest without a limit. */
const largest: Partial<Record<Variant, number>> = { hero: 1.3, title: 1.4, heading: 1.6 };

export interface AppTextProps extends TextProps {
  variant?: Variant;
  className?: string;
  /** The light around it, in neon at night. Screen and party names have it anyway. `null` for none. */
  glow?: PaintName | null;
}

export function AppText({
  variant = "body",
  className,
  children,
  glow = variant === "hero" || variant === "title" ? "lilac" : null,
  style,
  ...rest
}: AppTextProps) {
  const textGlow = useTextGlow();
  return (
    <Text
      accessibilityRole={variant === "title" || variant === "heading" || variant === "hero" ? "header" : undefined}
      maxFontSizeMultiplier={largest[variant]}
      className={cn(variantClass[variant], className)}
      style={glow ? [textGlow(glow), style] : style}
      {...rest}
    >
      {children}
    </Text>
  );
}
