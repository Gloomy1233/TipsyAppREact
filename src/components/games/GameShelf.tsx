import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Button, SegmentedControl, Sheet } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { useTheme } from "@/theme/ThemeProvider";
import type { GameKind } from "@/types/models";
import { GAMES } from "@/utils/games";

/** How it goes, and what "take one" means tonight. */
function StartSheet({ eventId, userId, kind, onClose }: { eventId: string; userId: string; kind: GameKind | null; onClose: () => void }) {
  // Keeps the words while the sheet goes down.
  const [last, setLast] = useState<GameKind>("truth");
  if (kind && kind !== last) setLast(kind);
  const [stakes, setStakes] = useState<"points" | "sips">("points");
  const { name, how } = copy.games.kinds[last];
  const start = useAction(
    async () => {
      await getApi().startGame(eventId, userId, last, stakes === "sips");
      onClose();
    },
    { title: copy.games.couldntStart },
  );
  return (
    <Sheet visible={!!kind} onClose={onClose} label={name}>
      <ScrollView className="shrink" bounces={false} showsVerticalScrollIndicator={false} contentContainerClassName="gap-5">
        <AppText variant="title">{name}</AppText>
        <View className="gap-3">
          {how.map((step, i) => (
            <View key={step} className="flex-row gap-3">
              <View className="h-6 w-6 items-center justify-center rounded-full bg-sunken">
                <AppText variant="micro" maxFontSizeMultiplier={1.2} className="text-ink">
                  {i + 1}
                </AppText>
              </View>
              <AppText className="flex-1">{step}</AppText>
            </View>
          ))}
        </View>
        <View className="gap-2">
          <AppText variant="label">{copy.games.takeOne}</AppText>
          <SegmentedControl
            value={stakes}
            onChange={setStakes}
            options={[
              { value: "points", label: copy.games.points },
              { value: "sips", label: copy.games.sips },
            ]}
          />
          <AppText variant="caption">{stakes === "sips" ? copy.games.sipsNote : copy.games.pointsNote}</AppText>
        </View>
        {start.error ? <AppText className="text-danger">{start.error}</AppText> : null}
        <Button title={copy.games.open} size="lg" fullWidth loading={start.busy} onPress={() => start.run()} />
      </ScrollView>
    </Sheet>
  );
}

/** Six games, like six cards on the table. */
export function GameShelf({ eventId, userId }: { eventId: string; userId: string }) {
  const { palette } = useTheme();
  const [picked, setPicked] = useState<GameKind | null>(null);
  return (
    <View className="gap-4">
      <View className="gap-1">
        <AppText variant="title">{copy.games.pickOne}</AppText>
        <AppText variant="caption">{copy.games.everyonePlays}</AppText>
      </View>
      <View className="flex-row flex-wrap justify-between gap-y-3">
        {GAMES.map(({ id, icon, paint, from }) => (
          <AnimatedPressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`${copy.games.kinds[id].name}. ${copy.games.kinds[id].hook}. ${copy.games.from(from)}`}
            pressScale={0.97}
            onPress={() => setPicked(id)}
            className="w-[48.4%] overflow-hidden rounded-lg border border-edge bg-surface"
          >
            <View className="h-24 items-center justify-center" style={{ backgroundColor: palette.paint[paint] }}>
              <Icon name={icon} size={40} strokeWidth={1.75} onPaint />
            </View>
            <View className="min-h-[104px] gap-1 p-3.5">
              <AppText variant="bodySemibold">{copy.games.kinds[id].name}</AppText>
              <AppText variant="caption">{copy.games.kinds[id].hook}</AppText>
            </View>
          </AnimatedPressable>
        ))}
      </View>
      <StartSheet eventId={eventId} userId={userId} kind={picked} onClose={() => setPicked(null)} />
    </View>
  );
}
