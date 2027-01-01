import React from "react";
import { Text, type TextProps } from "react-native";
import type { PaintName } from "@/theme/palette";
import { useLookName, useTextGlow } from "@/theme/ThemeProvider";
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
  heading: "font-sans-semibold text-[20px] leading-[26px] tracking-[-0.2px] text-ink",
  subheading: "font-sans-semibold text-[17px] leading-[23px] text-ink",
  body: "font-sans text-[16px] leading-[23px] text-ink",
  bodyMedium: "font-sans-medium text-[16px] leading-[23px] text-ink",
  bodySemibold: "font-sans-semibold text-[16px] leading-[23px] text-ink",
  caption: "font-sans text-[14px] leading-[19px] text-ink-dim",
  captionMedium: "font-sans-medium text-[14px] leading-[19px] text-ink-dim",
  micro: "font-sans-medium text-[12px] leading-[16px] text-ink-faint",
  label: "font-sans-medium text-[14px] leading-[19px] text-ink-dim",
};

/** Material's type scale: display small, headline small, title large, title medium, body, label. */
const materialClass: Record<Variant, string> = {
  hero: "font-display text-[36px] leading-[44px] text-ink",
  title: "font-display text-[28px] leading-[36px] text-ink",
  heading: "font-display text-[22px] leading-[28px] text-ink",
  subheading: "font-sans-medium text-[16px] leading-[24px] tracking-[0.15px] text-ink",
  body: "font-sans text-[16px] leading-[24px] tracking-[0.25px] text-ink",
  bodyMedium: "font-sans text-[16px] leading-[24px] tracking-[0.25px] text-ink",
  bodySemibold: "font-sans-medium text-[16px] leading-[24px] tracking-[0.15px] text-ink",
  caption: "font-sans text-[14px] leading-[20px] tracking-[0.25px] text-ink-dim",
  captionMedium: "font-sans-medium text-[14px] leading-[20px] tracking-[0.1px] text-ink-dim",
  micro: "font-sans-medium text-[12px] leading-[16px] tracking-[0.5px] text-ink-faint",
  label: "font-sans-medium text-[14px] leading-[20px] tracking-[0.1px] text-ink-dim",
};

/** Poster type is large already. Up to here it grows with the phone's text size, the rest without a limit. */
const largest: Partial<Record<Variant, number>> = { hero: 1.3, title: 1.4, heading: 1.6 };

export interface AppTextProps extends TextProps {
  variant?: Variant;
  className?: string;
  /** The light around it, in neon at night. For a party's name on its own page. */
  glow?: PaintName | null;
}

export function AppText({
  variant = "body",
  className,
  children,
  glow = null,
  style,
  ...rest
}: AppTextProps) {
  const textGlow = useTextGlow();
  const styles = useLookName() === "material" ? materialClass : variantClass;
  return (
    <Text
      accessibilityRole={variant === "title" || variant === "heading" || variant === "hero" ? "header" : undefined}
      maxFontSizeMultiplier={largest[variant]}
      className={cn(styles[variant], className)}
      style={glow ? [textGlow(glow), style] : style}
      {...rest}
    >
      {children}
    </Text>
  );
}
