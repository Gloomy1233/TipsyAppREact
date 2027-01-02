import React from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";
import { Icon } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Card } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useNow } from "@/hooks/useNow";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { spring } from "@/theme/motion";
import type { EventPoll } from "@/types/models";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";

function Answer({
  label,
  share,
  mine,
  shown,
  closed,
  onPress,
}: {
  label: string;
  /** 0 to 1. */
  share: number;
  mine: boolean;
  /** The result shows once I voted, or once it's over. */
  shown: boolean;
  closed: boolean;
  onPress: () => void;
}) {
  const percent = Math.round(share * 100);
  const bar = useAnimatedStyle(() => ({
    // As wide as the answer, and pushed out of it on the left.
    transform: [{ translateX: withSpring(`${shown ? Math.max(2, share * 100) - 100 : -100}%`, spring.firm) }],
  }));
  return (
    <AnimatedPressable
      accessibilityRole="radio"
      accessibilityLabel={shown ? copy.pollCard.percent(label, percent) : label}
      accessibilityState={{ checked: mine, disabled: closed }}
      disabled={closed}
      isStatus
      onPress={onPress}
      pressScale={0.98}
      haptic="light"
      className={cn(
        "min-h-[48px] justify-center overflow-hidden rounded-sm border-2",
        mine ? "border-brand" : "border-line",
      )}
    >
      {/* Under the words, so it must stay quiet enough to read them. Its end shows how far it goes. */}
      <Animated.View
        className={cn("absolute inset-0 border-r-4", mine ? "border-brand bg-brand-soft" : "border-line bg-sunken")}
        style={bar}
      />
      <View className="flex-row items-center gap-2 px-3.5 py-3">
        {mine ? <Icon name="check" size={18} /> : null}
        <AppText variant={mine ? "bodySemibold" : "body"} className="flex-1">
          {label}
        </AppText>
        {shown ? <AppText variant="captionMedium" className="text-ink">{percent}%</AppText> : null}
      </View>
    </AnimatedPressable>
  );
}

export function PollCard({ poll }: { poll: EventPoll }) {
  const userId = useMyUserId();
  const now = useNow(poll.closesAt ?? 0);
  const closed = poll.closesAt !== null && poll.closesAt <= now;
  const vote = useAction(
    (optionId: string) =>
      userId ? getApi().votePoll(poll.eventId, poll.id, userId, optionId) : undefined,
    { title: copy.pollCard.yourVoteDidntCount },
  );
  const mine = userId ? poll.votedBy[userId] : undefined;
  const total = poll.options.reduce((sum, o) => sum + o.votes, 0);

  return (
    <Card className="gap-3 p-4">
      <View className="flex-row items-start gap-2.5">
        <Icon name="numbers" size={24} />
        <AppText variant="subheading" className="flex-1">
          {poll.question}
        </AppText>
      </View>
      <View className="gap-2" accessibilityRole="radiogroup">
        {poll.options.map((o) => (
          <Answer
            key={o.id}
            label={o.label}
            share={total > 0 ? o.votes / total : 0}
            mine={mine === o.id}
            shown={!!mine || closed}
            closed={closed}
            onPress={() => vote.run(o.id)}
          />
        ))}
      </View>
      <AppText variant="caption">
        {(closed ? copy.pollCard.closed : mine ? copy.pollCard.voted : copy.pollCard.open)(total)}
      </AppText>
    </Card>
  );
}
