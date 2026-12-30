import React from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";
import { Icon } from "@/components/icons/Icon";
import type { EventPoll } from "@/types/models";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { spring } from "@/theme/motion";
import { AnimatedPressable, AppText, Card } from "@/components/ui";
import { cn } from "@/utils/cn";

function PollOptionRow({
  label,
  votes,
  total,
  selected,
  voted,
  onPress,
}: {
  label: string;
  votes: number;
  total: number;
  selected: boolean;
  voted: boolean;
  onPress: () => void;
}) {
  const pct = total > 0 ? votes / total : 0;
  const barStyle = useAnimatedStyle(() => ({
    width: withSpring(`${Math.max(voted ? 4 : 0, pct * 100)}%`, spring.firm),
  }));

  return (
    <AnimatedPressable
      accessibilityRole="radio"
      accessibilityLabel={voted ? `${label}, ${total > 0 ? Math.round(pct * 100) : 0} percent` : label}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      pressScale={0.98}
      haptic="light"
    >
      <View
        className={cn(
          "min-h-[48px] justify-center overflow-hidden rounded-sm border",
          selected ? "border-brand" : "border-line",
        )}
      >
        <Animated.View
          className={cn(
            "absolute inset-y-0 left-0",
            selected ? "bg-brand" : "bg-sunken",
          )}
          style={barStyle}
        />
        <View className="flex-row items-center justify-between px-3.5 py-3">
          <AppText
            variant="bodyMedium"
            className={cn("flex-1", selected && pct > 0.6 && "text-on-paint")}
            numberOfLines={2}
          >
            {label}
          </AppText>
          {voted && (
            <AppText
              variant="captionMedium"
              className={selected && pct > 0.9 ? "text-on-paint" : "text-ink"}
            >
              {total > 0 ? Math.round(pct * 100) : 0}%
            </AppText>
          )}
        </View>
      </View>
    </AnimatedPressable>
  );
}

export function PollCard({ poll }: { poll: EventPoll }) {
  const userId = useMyUserId();
  const vote = useAction(
    (optionId: string) =>
      userId ? getApi().votePoll(poll.eventId, poll.id, userId, optionId) : undefined,
    { title: "Your vote didn't count" },
  );
  const myVote = userId ? poll.votedBy[userId] : undefined;
  const total = poll.options.reduce((s, o) => s + o.votes, 0);

  return (
    <Card className="gap-3 p-4">
      <View className="flex-row items-center gap-2">
        <Icon name="numbers" size={24} />
        <AppText variant="subheading" className="flex-1">
          {poll.question}
        </AppText>
      </View>
      <View className="gap-2">
        {poll.options.map((o) => (
          <PollOptionRow
            key={o.id}
            label={o.label}
            votes={o.votes}
            total={total}
            selected={myVote === o.id}
            voted={!!myVote}
            onPress={() => vote.run(o.id)}
          />
        ))}
      </View>
      <AppText variant="micro">
        {total} vote{total === 1 ? "" : "s"}
        {myVote ? "" : ". Tap to vote"}
      </AppText>
    </Card>
  );
}
