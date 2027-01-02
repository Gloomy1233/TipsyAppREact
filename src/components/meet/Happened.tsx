import * as Haptics from "expo-haptics";
import React, { useEffect } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { AppText, Avatar, Burst, IconButton } from "@/components/ui";
import { copy } from "@/copy";
import { arrive } from "@/theme/motion";
import { useTheme } from "@/theme/ThemeProvider";
import { nameIn } from "@/utils/meet";
import type { Meet } from "@/utils/meetRoom";

/** Two people did it. The best moment there is here, so it gets paper in the air. */
export function Happened({ meet, userId, onClose }: { meet: Meet; userId: string; onClose: () => void }) {
  const { palette } = useTheme();
  const name = nameIn(meet, userId);
  const { duel, face, pair } = copy.meet;
  const title =
    meet.kind === "pair"
      ? pair.met(name)
      : meet.kind === "face"
        ? meet.userIds[0] === userId
          ? face.found(name)
          : pair.met(name)
        : meet.winnerId === userId
          ? duel.won
          : meet.winnerId
            ? duel.lost(name)
            : duel.draw;
  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [meet.id]);
  return (
    <Animated.View key={meet.id} entering={arrive.pop}>
      <View className="items-center gap-3 rounded-xl px-5 py-6" style={{ backgroundColor: palette.paint.pistachio }} accessibilityLiveRegion="polite">
        <Burst play={meet.id} />
        <View className="flex-row">
          {meet.userIds.map((id, i) => (
            <View key={id} className={i ? "-ml-4" : ""}>
              <Avatar uri={meet.people[id]?.avatarUrl} name={meet.people[id]?.name ?? ""} size="lg" />
            </View>
          ))}
        </View>
        <AppText variant="title" className="text-center text-on-paint">
          {title}
        </AppText>
        <AppText className="text-center text-on-paint">{meet.lit ? pair.light : pair.noLight}</AppText>
        <View className="absolute right-1 top-1">
          <IconButton icon="close" look="plain" label={copy.meet.close} onPress={onClose} />
        </View>
      </View>
    </Animated.View>
  );
}
