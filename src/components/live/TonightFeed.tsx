import React from "react";
import { ScrollView, View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Card, EmptyState, LoadError, Skeleton } from "@/components/ui";
import { useOpenEventChat } from "@/hooks/useOpenChat";
import { useSubscription } from "@/hooks/useSubscription";
import { getApi } from "@/services/api";
import type { EventAnnouncement, EventPoll, TipsyEvent } from "@/types/models";
import { fromNow } from "@/utils/datetime";
import { hasExtra } from "@/utils/extras";
import type { PaintName } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";
import { GameBanner } from "@/components/games/GameBanner";
import { MeetBanner } from "@/components/meet/MeetBanner";
import { PollCard } from "./PollCard";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";

function Announcement({ item }: { item: EventAnnouncement }) {
  return (
    <Card className="gap-2 p-4">
      <View accessible className="gap-2">
        <View className="flex-row items-center gap-2">
          <Icon name={item.pinned ? "pinned" : "announce"} size={20} />
          <AppText variant="captionMedium" className="flex-1">
            {copy.tonightFeed.fromTheHost(fromNow(item.createdAt))}
          </AppText>
        </View>
        <AppText>{item.text}</AppText>
      </View>
    </Card>
  );
}

/** One thing to do right now. Square enough for a thumb, in a color of its own. */
function ActionTile({ icon, paint, title, alone = false, onPress }: { icon: IconName; paint: PaintName; title: string; /** Nothing beside it: a row. */ alone?: boolean; onPress: () => void }) {
  const { palette } = useTheme();
  return (
    <AnimatedPressable
      accessibilityLabel={title}
      haptic="light"
      pressScale={0.93}
      onPress={onPress}
      className={cn("min-w-[100px] flex-1 gap-3 rounded-lg p-3.5", alone ? "min-h-[60px] flex-row items-center px-5" : "min-h-[96px] justify-between")}
      style={{ backgroundColor: palette.paint[paint] }}
    >
      <Icon name={icon} size={28} onPaint />
      <AppText variant="bodySemibold" className="text-on-paint">
        {title}
      </AppText>
    </AnimatedPressable>
  );
}

/** What the host says and asks, newest first, pinned over the rest. */
export function TonightFeed({
  top,
  event,
  isHost,
  onAnnounce,
  onPoll,
  ending,
  isEnding,
  meets,
}: {
  /** What needs an answer now. */
  top?: React.ReactNode;
  event: TipsyEvent;
  isHost: boolean;
  onAnnounce: () => void;
  onPoll: () => void;
  /** The last songs: first of all once they play, and the last thing on the page until then. */
  ending?: React.ReactNode;
  isEnding: boolean;
  /** Me, if I'm here and could meet people. */
  meets: string | null;
}) {
  const eventId = event.id;
  const announcements = useSubscription<EventAnnouncement[]>(
    (cb, onError) => getApi().subscribeAnnouncements(eventId, cb, onError),
    [eventId],
  );
  const polls = useSubscription<EventPoll[]>(
    (cb, onError) => getApi().subscribePolls(eventId, cb, onError),
    [eventId],
  );
  const openChat = useOpenEventChat();
  const feed = [...(announcements.data ?? [])].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  const asked = polls.data ?? [];
  const error = announcements.error ?? polls.error;

  return (
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      contentContainerClassName="gap-3 px-5 pb-8 pt-1"
    >
      {top}
      {isEnding ? ending : null}
      {meets ? <MeetBanner eventId={eventId} userId={meets} /> : null}
      {hasExtra(event, "games") ? <GameBanner eventId={eventId} /> : null}
      <View className="flex-row flex-wrap gap-3">
        {isHost ? (
          <>
            <ActionTile icon="announce" paint="honey" title={copy.tonightFeed.tellEveryone} onPress={onAnnounce} />
            <ActionTile icon="numbers" paint="rose" title={copy.tonightFeed.askTheCrowd} onPress={onPoll} />
          </>
        ) : null}
        <ActionTile icon="chats" paint="lilac" title={copy.common.partyChat} alone={!isHost} onPress={() => openChat.run(eventId)} />
      </View>
      {error ? (
        <LoadError
          error={error}
          onRetry={() => {
            announcements.retry();
            polls.retry();
          }}
        />
      ) : announcements.loading || polls.loading ? (
        <Skeleton className="h-24 w-full rounded-lg" />
      ) : (
        <>
          {feed.map((a) => (
            <Announcement key={a.id} item={a} />
          ))}
          {asked.map((p) => (
            <PollCard key={p.id} poll={p} />
          ))}
          {feed.length === 0 && asked.length === 0 ? (
            <EmptyState
              icon="dj"
              title={copy.tonightFeed.theNightIsYoung}
              message={
                isHost
                  ? copy.tonightFeed.tellEveryoneWhereThe
                  : copy.tonightFeed.whatTheHostSays
              }
            />
          ) : null}
        </>
      )}
      {isEnding ? null : ending}
    </ScrollView>
  );
}
