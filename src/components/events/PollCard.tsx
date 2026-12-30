import React from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { BarChart3 } from "lucide-react-native";
import type { EventPoll } from "@/types/models";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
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
    width: withSpring(`${Math.max(voted ? 4 : 0, pct * 100)}%`, {
      damping: 20,
      stiffness: 160,
    }),
  }));

  return (
    <AnimatedPressable onPress={onPress} pressScale={0.98} haptic="light">
      <View
        className={cn(
          "overflow-hidden rounded-md border",
          selected ? "border-brand" : "border-line",
        )}
      >
        <Animated.View
          className={cn(
            "absolute inset-y-0 left-0",
            selected ? "bg-brand/25" : "bg-sunken",
          )}
          style={barStyle}
        />
        <View className="flex-row items-center justify-between px-3.5 py-3">
          <AppText variant="bodyMedium" className="flex-1" numberOfLines={1}>
            {label}
          </AppText>
          {voted && (
            <AppText
              variant="captionMedium"
              className={selected ? "text-brand" : undefined}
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
  const { palette } = useTheme();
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
        <BarChart3 size={16} color={palette.brand} />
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
        {myVote ? "" : " · tap to vote"}
      </AppText>
    </Card>
  );
}
