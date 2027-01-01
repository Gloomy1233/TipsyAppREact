import { useRouter } from "expo-router";
import React from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AnimatedPressable, AppText } from "@/components/ui";
import { copy } from "@/copy";
import { useGame } from "@/hooks/useGame";
import { useTheme } from "@/theme/ThemeProvider";
import { gameOf } from "@/utils/games";

/** The way to the games from live mode. It says so when one is on. */
export function GameBanner({ eventId }: { eventId: string }) {
  const router = useRouter();
  const { palette } = useTheme();
  const { data: game } = useGame(eventId, true);
  const { icon, paint } = game ? gameOf(game.kind) : ({ icon: "dice", paint: "rose" } as const);
  const title = game ? copy.games.isOn(copy.games.kinds[game.kind].name) : copy.games.somethingToPlay;
  const note = game ? copy.games.atTheTable(game.players.length) : copy.games.somethingToPlayNote;
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${note}`}
      pressScale={0.98}
      onPress={() => router.push(`/event/${eventId}/games`)}
      className="flex-row items-center gap-3.5 rounded-lg border border-edge bg-surface p-3"
    >
      <View className="h-14 w-14 items-center justify-center rounded-md" style={{ backgroundColor: palette.paint[paint] }}>
        <Icon name={icon} size={28} onPaint />
      </View>
      <View className="flex-1">
        <AppText variant="bodySemibold">{title}</AppText>
        <AppText variant="caption">{note}</AppText>
      </View>
      <Icon name="forward" size={20} color={palette.inkDim} />
    </AnimatedPressable>
  );
}
