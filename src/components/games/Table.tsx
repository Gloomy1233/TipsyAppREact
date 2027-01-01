import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";
import { AppText, Avatar } from "@/components/ui";
import type { Player } from "@/hooks/useGame";
import { arrive } from "@/theme/motion";
import { useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";

const SIZE = 288;
/** Heavy glass on a wooden floor: a good push, and a long way to rest. */
const SPIN = { duration: 2200, easing: Easing.bezier(0.12, 0.8, 0.2, 1) };

function Bottle() {
  const { palette } = useTheme();
  return (
    <Svg width={44} height={132} viewBox="0 0 44 132">
      <Path
        d="M17 14v22c0 8-11 12-11 28v54c0 6 4 10 10 10h12c6 0 10-4 10-10V64c0-16-11-20-11-28V14Z"
        fill={palette.paint.pistachio}
      />
      <Rect x="15" y="3" width="14" height="12" rx="3.5" fill={palette.paint.honey} />
      <Rect x="6" y="76" width="32" height="26" fill={palette.paint.coral} />
    </Svg>
  );
}

/** Everybody in a circle. In truth or dare a bottle lies in the middle and points at whose turn it is. */
export function Table({
  players,
  turnId = null,
  round = 0,
  bottle = false,
  children,
}: {
  players: Player[];
  turnId?: string | null;
  round?: number;
  bottle?: boolean;
  /** In the middle, where there is no bottle. */
  children?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const small = players.length > 8;
  const face = small ? 36 : 60;
  const seat = face + 24;
  const ring = SIZE / 2 - seat / 2;
  const at = players.findIndex((p) => p.id === turnId);
  const angle = at < 0 ? 0 : (at / players.length) * 360;

  const turn = useSharedValue(angle);
  useEffect(() => {
    if (!bottle || !round) return;
    // Always forward, three times round and on to them.
    const from = turn.get();
    const to = from - (from % 360) + 1080 + angle;
    turn.set(reduced ? angle : withTiming(to, SPIN));
    // A new player moves the seats, which is no reason to spin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, bottle]);
  const spinning = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));

  return (
    <View className="items-center justify-center self-center rounded-full bg-sunken" style={{ width: SIZE, height: SIZE }}>
      {bottle ? (
        <Animated.View style={spinning} accessible={false} importantForAccessibility="no-hide-descendants">
          <Bottle />
        </Animated.View>
      ) : (
        <View className="max-w-[150px] items-center">{children}</View>
      )}
      {players.map((p, i) => {
        const a = (i / players.length) * 2 * Math.PI;
        const mine = p.id === turnId;
        return (
          <Animated.View
            key={p.id}
            entering={arrive.pop}
            accessible
            accessibilityLabel={p.name}
            className="absolute items-center"
            style={{ width: seat + 12, left: SIZE / 2 + Math.sin(a) * ring - seat / 2 - 6, top: SIZE / 2 - Math.cos(a) * ring - seat / 2 + 2 }}
          >
            <View className={cn("rounded-full border-2", mine ? "border-brand-mark" : "border-transparent")}>
              <Avatar uri={p.avatarUrl} name={p.name} size={small ? "sm" : "lg"} />
            </View>
            {small ? null : (
              <AppText variant="micro" numberOfLines={1} maxFontSizeMultiplier={1.2} className={mine ? "text-ink" : undefined}>
                {p.name}
              </AppText>
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}
