import React from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { AppText, Avatar, Button, Card } from "@/components/ui";
import { copy } from "@/copy";
import { useMeetMove } from "@/hooks/useMeet";
import { arrive } from "@/theme/motion";
import { nameIn, squaresOf } from "@/utils/meet";
import type { Meet } from "@/utils/meetRoom";
import { DuelCard } from "./Duels";

/** Somebody waits for my answer: "is that you?", or a duel. Saying no costs nothing. */
export function Asked({ eventId, userId, meet }: { eventId: string; userId: string; meet: Meet }) {
  const answer = useMeetMove(eventId);
  const name = nameIn(meet, userId);
  const from = meet.userIds[0]!;
  const face = meet.kind === "face";
  const { thatsMe, notMe, isItYou } = copy.meet.face;
  const { asks, on, notNow } = copy.meet.duel;
  const say = (yes: boolean) => answer.run({ do: "answer", meetId: meet.id, yes });
  return (
    <Animated.View entering={arrive.drop}>
      <Card className="gap-4 p-4">
        <View className="flex-row items-center gap-3">
          <Avatar uri={meet.people[from]?.avatarUrl} name={meet.people[from]?.name ?? name} size="md" />
          <View className="flex-1">
            <AppText variant={face ? "caption" : "bodySemibold"}>{face ? isItYou(name) : asks(name)}</AppText>
            {face ? <AppText variant="subheading">{squaresOf(eventId, from)[meet.card]}</AppText> : null}
          </View>
        </View>
        {face ? null : <DuelCard card={meet.card} />}
        <View className="flex-row gap-2">
          <Button title={face ? thatsMe : on} className="flex-1" loading={answer.busy} onPress={() => say(true)} />
          <Button title={face ? notMe : notNow} variant="secondary" className="flex-1" disabled={answer.busy} onPress={() => say(false)} />
        </View>
      </Card>
    </Animated.View>
  );
}
