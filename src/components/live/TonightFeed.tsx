import React from "react";
import { ScrollView, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AppText, Button, Card, EmptyState, ListRow, LoadError, Skeleton } from "@/components/ui";
import { useOpenEventChat } from "@/hooks/useOpenChat";
import { useSubscription } from "@/hooks/useSubscription";
import { getApi } from "@/services/api";
import type { EventAnnouncement, EventPoll } from "@/types/models";
import { fromNow } from "@/utils/datetime";
import { GameBanner } from "@/components/games/GameBanner";
import { PollCard } from "./PollCard";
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

/** What the host says and asks, newest first, pinned over the rest. */
export function TonightFeed({
  eventId,
  isHost,
  onAnnounce,
  onPoll,
  top,
}: {
  eventId: string;
  isHost: boolean;
  onAnnounce: () => void;
  onPoll: () => void;
  /** What comes before everything else tonight. */
  top?: React.ReactNode;
}) {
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
      contentContainerClassName="gap-3 px-5 pb-8"
    >
      {top}
      <GameBanner eventId={eventId} />
      {isHost ? (
        <View className="flex-row flex-wrap gap-2.5">
          <Button title={copy.tonightFeed.tellEveryone} variant="secondary" size="sm" icon="announce" onPress={onAnnounce} />
          <Button title={copy.tonightFeed.askTheCrowd} variant="secondary" size="sm" icon="numbers" onPress={onPoll} />
        </View>
      ) : null}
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
      <ListRow
        icon="chats"
        title={copy.common.partyChat}
        subtitle={copy.tonightFeed.everyoneWhosInIs}
        className="px-0"
        onPress={() => openChat.run(eventId)}
      />
    </ScrollView>
  );
}
