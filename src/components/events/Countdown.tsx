import React from "react";
import { View } from "react-native";
import type { PaintName } from "@/theme/palette";
import { useGlow, useTheme } from "@/theme/ThemeProvider";
import { useCountdown } from "@/hooks/useCountdown";
import { pluralize } from "@/utils/format";
import { AppText } from "@/components/ui";
import { arch } from "@/components/door/Door";
import { cn } from "@/utils/cn";

/** Four windows over the door that light up one by one as the night comes closer. */
export function Countdown({ startsAt, paint, className }: { startsAt: number; paint: PaintName; className?: string }) {
  const { palette } = useTheme();
  const glow = useGlow();
  const { days, hours, minutes, seconds, done } = useCountdown(startsAt);
  if (done) return null;
  const parts = [
    { value: days, name: "day" },
    { value: hours, name: "hour" },
    { value: minutes, name: "min", said: "minute" },
    { value: seconds, name: "sec", said: "second" },
  ];
  // Days that are over are dark. What is still counting is lit.
  const first = parts.findIndex((p) => p.value > 0);

  return (
    <View className={cn("gap-3", className)}>
      <AppText variant="heading">Doors open in</AppText>
      <View
        accessible
        // Without the seconds: a screen reader would never get to the end of them.
        accessibilityLabel={`Doors open in ${parts
          .slice(0, 3)
          .filter((p) => p.value > 0)
          .map((p) => pluralize(p.value, p.said ?? p.name))
          .join(", ") || "less than a minute"}`}
        className="flex-row gap-2.5"
      >
        {parts.map((p, i) => {
          const lit = i >= first;
          return (
            <View
              key={p.name}
              className="flex-1 items-center pb-2.5 pt-5"
              style={[
                arch(76, 10),
                {
                  backgroundColor: lit ? palette.stage[paint] : palette.sunken,
                  borderWidth: palette.glow ? 1.5 : 0,
                  borderColor: lit ? palette.paint[paint] : palette.line,
                },
                lit && glow(paint, 7),
              ]}
            >
              <AppText
                variant="title"
                accessibilityRole="none"
                maxFontSizeMultiplier={1.15}
                glow={lit ? paint : null}
                className={lit ? "text-on-stage" : "text-ink-faint"}
                // Every digit as wide as the next, or the row trembles each second.
                style={{ fontVariant: ["tabular-nums"] }}
              >
                {String(p.value).padStart(2, "0")}
              </AppText>
              <AppText
                variant="caption"
                maxFontSizeMultiplier={1.3}
                className={lit ? "text-on-stage-dim" : "text-ink-faint"}
              >
                {p.value === 1 || p.name === "min" || p.name === "sec" ? p.name : `${p.name}s`}
              </AppText>
            </View>
          );
        })}
      </View>
    </View>
  );
}
