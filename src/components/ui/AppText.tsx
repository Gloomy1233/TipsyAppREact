import React from "react";
import { Text, type TextProps } from "react-native";
import { cn } from "@/utils/cn";

type Variant =
  | "hero" // display font, huge
  | "title" // display font, screen titles
  | "heading" // section headings
  | "subheading"
  | "body"
  | "bodyMedium"
  | "bodySemibold"
  | "caption"
  | "captionMedium"
  | "micro"
  | "label"; // uppercase micro label

const variantClass: Record<Variant, string> = {
  hero: "font-display text-[34px] leading-[42px] text-ink tracking-tight",
  title: "font-display text-[24px] leading-[32px] text-ink tracking-tight",
  heading: "font-display-semi text-[18px] leading-[26px] text-ink",
  subheading: "font-sans-semibold text-[16px] leading-[22px] text-ink",
  body: "font-sans text-[15px] leading-[22px] text-ink",
  bodyMedium: "font-sans-medium text-[15px] leading-[22px] text-ink",
  bodySemibold: "font-sans-semibold text-[15px] leading-[22px] text-ink",
  caption: "font-sans text-[13px] leading-[18px] text-ink-dim",
  captionMedium: "font-sans-medium text-[13px] leading-[18px] text-ink-dim",
  micro: "font-sans-medium text-[11px] leading-[14px] text-ink-faint",
  label:
    "font-sans-semibold text-[11px] leading-[14px] text-ink-faint uppercase tracking-[1.5px]",
};

export interface AppTextProps extends TextProps {
  variant?: Variant;
  className?: string;
}

export function AppText({
  variant = "body",
  className,
  children,
  ...rest
}: AppTextProps) {
  return (
    <Text className={cn(variantClass[variant], className)} {...rest}>
      {children}
    </Text>
  );
}
