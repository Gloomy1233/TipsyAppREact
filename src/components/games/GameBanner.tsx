import { useRouter } from "expo-router";
import React from "react";
import { View } from "react-native";
import { PartyPoster } from "@/components/events/PartyPoster";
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
  const colors = palette.posters[2]!;
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${note}`}
      pressScale={0.96}
      onPress={() => router.push(`/event/${eventId}/games`)}
      className="min-h-[116px] flex-row items-center overflow-hidden rounded-xl"
      style={{ backgroundColor: colors.wall }}
    >
      <View className="flex-1 gap-1 py-4 pl-5">
        <AppText variant="heading" style={{ color: colors.on }}>
          {title}
        </AppText>
        <AppText variant="caption" style={{ color: colors.on }}>
          {note}
        </AppText>
      </View>
      <View className="h-[116px] w-[128px]">
        <PartyPoster category="games" colors={colors} />
        {game ? (
          <View className="absolute inset-0 items-center justify-center">
            <View className="h-[68px] w-[68px] items-center justify-center rounded-full border-4" style={{ backgroundColor: palette.paint[paint], borderColor: colors.pale }}>
              <Icon name={icon} size={32} onPaint />
            </View>
          </View>
        ) : null}
      </View>
    </AnimatedPressable>
  );
}
