import React from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { AppText } from "@/components/ui";
import { copy } from "@/copy";
import { arrive } from "@/theme/motion";
import { useTheme } from "@/theme/ThemeProvider";
import { burst, cookie } from "@/utils/shapes";

/** The wall behind the top of the chats, so that the clock can stand on it too. */
export const useChatsPaint = () => useTheme().palette.posters[1]!;

/** Two people talking at once. The light is on while something is unread. */
function Talk({ lit }: { lit: boolean }) {
  const c = useChatsPaint();
  return (
    <Svg width={142} height={102} viewBox="0 0 156 112">
      <Path d={cookie(98, 56, 54, 9, 0.14)} fill={c.big} />
      <Path d="M70 8H132A18 18 0 0 1 150 26V44A18 18 0 0 1 132 62H128L134 76L112 62H70A18 18 0 0 1 52 44V26A18 18 0 0 1 70 8Z" fill={c.deep} />
      <Rect x={68} y={23} width={62} height={7} rx={3.5} fill={c.pop} />
      <Rect x={68} y={38} width={40} height={7} rx={3.5} fill={c.pale} />
      <Path d="M26 50H84A18 18 0 0 1 102 68V80A18 18 0 0 1 84 98H46L22 110L30 98H26A18 18 0 0 1 8 80V68A18 18 0 0 1 26 50Z" fill={c.pale} />
      {[36, 55, 74].map((x) => (
        <Circle key={x} cx={x} cy={74} r={5.5} fill={c.deep} />
      ))}
      {lit ? <Path d={burst(134, 90, 16, 10, 0.6)} fill={c.pop} /> : null}
    </Svg>
  );
}

/** The top of the chats: whether anyone is waiting to hear from you. */
export function ChatsHero({
  waiting,
  children,
}: {
  /** Chats with something new. Null while nobody knows. */
  waiting: number | null;
  /** The button on the wall. */
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const c = useChatsPaint();
  return (
    <View className="rounded-b-xl px-5 pb-5" style={{ paddingTop: insets.top + 10, backgroundColor: c.wall }}>
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-1 pt-1">
          <AppText variant="hero" style={{ color: c.on }}>
            {copy.chats.chats}
          </AppText>
          {waiting === null ? null : (
            <AppText variant="bodySemibold" style={{ color: c.on }}>
              {waiting > 0 ? copy.chats.waitingForYou(waiting) : copy.chats.allRead}
            </AppText>
          )}
        </View>
        <Animated.View entering={arrive.pop} className="mt-12">
          <Talk lit={!!waiting} />
        </Animated.View>
      </View>
      <View className="absolute right-5" style={{ top: insets.top + 10 }}>
        {children}
      </View>
    </View>
  );
}
