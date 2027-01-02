import { useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { Icon } from "@/components/icons/Icon";
import { AppText, Button, Card, Chip } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useFriendshipWith } from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { arrive } from "@/theme/motion";
import type { EventMember, ReviewAgain, ReviewGood, TipsyEvent } from "@/types/models";
import { firstName } from "@/utils/meet";
import { AGAIN, canReview, GOOD, GOOD_MAX } from "@/utils/reviews";

/** "Would you go to another party of Maria's?" For the days after, and only for who was there. */
export function ReviewCard({ event, member, now }: { event: TipsyEvent; member: EventMember | null; now: number }) {
  const { friendship } = useFriendshipWith(event.hostId);
  const may = canReview(event, member, friendship, now);
  const userId = member?.userId ?? "";
  const key = ["review", event.id, userId];
  const client = useQueryClient();
  const { data: before, isSuccess } = useQuery({ queryKey: key, queryFn: () => getApi().getMyReview(event.id, userId), enabled: may });
  const [again, setAgain] = useState<ReviewAgain | null>(null);
  const [good, setGood] = useState<ReviewGood[]>([]);
  const words = copy.reviews;
  const host = firstName(event.host.displayName);
  const send = useAction(
    async () => {
      if (!again) return;
      await getApi().reviewParty(event.id, userId, { again, good });
      await client.invalidateQueries({ queryKey: key });
      setAgain(null);
    },
    { title: words.failed },
  );
  if (!may || !isSuccess || before === "soon") return null;

  if (before && !again) {
    return (
      <Card className="flex-row items-center gap-3 p-4">
        <Icon name="heart" size={26} play={before.at} />
        <View className="flex-1">
          <AppText variant="bodySemibold">{words.thanks}</AppText>
          <AppText variant="caption">{words.thanksNote(words.again[before.again])}</AppText>
        </View>
        <Button
          title={words.change}
          size="sm"
          variant="ghost"
          onPress={() => {
            setAgain(before.again);
            setGood(before.good);
          }}
        />
      </Card>
    );
  }
  return (
    <Card className="gap-4 p-4">
      <AppText variant="subheading">{words.question(host)}</AppText>
      <View className="flex-row flex-wrap gap-2">
        {AGAIN.map((x) => (
          <Chip key={x} label={words.again[x]} selected={again === x} onPress={() => setAgain(x)} />
        ))}
      </View>
      {again ? (
        <Animated.View entering={arrive.rise} className="gap-4">
          <View className="gap-2">
            <AppText variant="label">{words.good}</AppText>
            <AppText variant="caption">{words.upTo(GOOD_MAX)}</AppText>
            <View className="flex-row flex-wrap gap-2">
              {GOOD.map((x) => {
                const on = good.includes(x);
                return (
                  <Chip
                    key={x}
                    label={words.goods[x]}
                    selected={on}
                    disabled={!on && good.length >= GOOD_MAX}
                    onPress={() => setGood((list) => (on ? list.filter((g) => g !== x) : [...list, x]))}
                  />
                );
              })}
            </View>
          </View>
          <Button title={before ? words.save : words.send} loading={send.busy} onPress={() => send.run()} />
        </Animated.View>
      ) : null}
      <AppText variant="caption">{words.secret(host)}</AppText>
    </Card>
  );
}
