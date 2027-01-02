import React from "react";
import { View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { paintClass, roles, type PaintName } from "@/theme/palette";
import { useGlow, useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { AppText } from "./AppText";
import { Beat } from "./Beat";

type Tone = "brand" | "accent" | "success" | "warning" | "danger" | "info" | "live" | "neutral";

const toneClass: Record<Tone, string> = {
  brand: "bg-brand",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  info: "bg-info",
  live: "bg-live",
  danger: "bg-danger-soft",
  neutral: "bg-sunken",
};

export interface BadgeProps {
  label: string;
  tone?: Tone;
  icon?: IconName;
  /** The color of a kind of party, in place of a tone. */
  paint?: PaintName;
  /** Dancing bars in place of the icon: for the one party that is on and mine. */
  beat?: boolean;
  className?: string;
}

/** How something stands: live, full, cancelled. Also the sign of a party on its photo. Other facts are plain text. */
export function Badge({ label, tone: given = "neutral", paint: sign, icon, beat, className }: BadgeProps) {
  const { palette } = useTheme();
  const glow = useGlow();
  const tone = sign ? "brand" : given;
  const paint: PaintName | undefined = sign ?? (tone === "danger" || tone === "neutral" ? undefined : roles[tone]);
  const text = tone === "danger" ? "text-danger" : tone === "neutral" ? "text-ink-dim" : "text-on-paint";
  const glyph = icon ?? (tone === "live" ? "live" : null);
  return (
    <View
      style={paint && glow(paint, 5)}
      className={cn(
        "flex-row items-center gap-1.5 self-start rounded-xs px-2.5 py-1",
        sign ? paintClass[sign].fill : toneClass[tone],
        className,
      )}
    >
      {beat ? (
        <Beat color={palette.onPaint} size={13} />
      ) : glyph ? (
        <Icon
          name={glyph}
          size={14}
          paint={null}
          strokeWidth={2.4}
          color={tone === "danger" ? palette.danger : tone === "neutral" ? palette.inkDim : palette.onPaint}
          // The lamp flickers on once. It doesn't blink all night.
          playOnMount={tone === "live"}
        />
      ) : null}
      <AppText variant="micro" className={cn("font-sans-semibold text-[13px] leading-[17px]", text)}>
        {label}
      </AppText>
    </View>
  );
}
