import React, { useRef } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { AppText, Burst } from "@/components/ui";
import { copy } from "@/copy";
import { useGrew } from "@/hooks/useGrew";
import { arrive } from "@/theme/motion";
import { alpha } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";
import { houseOf } from "@/utils/meet";
import { WINDOWS } from "@/utils/meetRoom";

/** What the whole party does together: every two people who meet put one light on. */
export function House({ lights, mine }: { lights: number; /** How many of them are mine. */ mine: number }) {
  const { palette } = useTheme();
  const { number, lit } = houseOf(lights);
  const colors = palette.posters[(number - 1) % palette.posters.length]!;
  // A whole house is worth a little paper.
  const full = useGrew(Math.floor(lights / WINDOWS));
  // Only what comes on while I'm looking moves.
  const before = useRef(lights);
  const words = copy.meet.house;
  const now = lit === WINDOWS ? words.full : words.lit(lit, WINDOWS);
  const title = number > 1 ? words.which(number, now) : now;
  const note = mine ? words.mine(mine) : words.note;
  return (
    <View accessible accessibilityLabel={`${title}. ${note}`}>
      {full ? <Burst play={full} /> : null}
      <Svg width="100%" height={26} viewBox="0 0 100 10" preserveAspectRatio="none">
        <Path d="M0 10 L50 0 L100 10 Z" fill={colors.wall} />
      </Svg>
      <View className="gap-3 rounded-b-xl px-4 pb-4 pt-1" style={{ backgroundColor: colors.wall, marginTop: -1 }}>
        {[0, 6].map((from) => (
          <View key={from} className="flex-row gap-2.5">
            {Array.from({ length: WINDOWS / 2 }, (_, i) => from + i).map((i) => (
              <View key={i} className="h-9 flex-1 overflow-hidden rounded-t-full" style={{ backgroundColor: alpha(colors.on, 0.18) }}>
                {i < lit ? (
                  <Animated.View
                    key={`${number}-${i}`}
                    entering={lights > before.current && i === lit - 1 ? arrive.pop : undefined}
                    className="h-full w-full rounded-t-full"
                    style={{ backgroundColor: palette.paint.honey, boxShadow: `0 0 12px ${alpha(palette.paint.honey, 0.8)}` }}
                  />
                ) : null}
              </View>
            ))}
          </View>
        ))}
        <View className="flex-row flex-wrap items-baseline justify-between gap-x-3">
          <AppText variant="bodySemibold" style={{ color: colors.on }}>
            {title}
          </AppText>
          <AppText variant="caption" style={{ color: colors.on }}>
            {note}
          </AppText>
        </View>
      </View>
    </View>
  );
}
