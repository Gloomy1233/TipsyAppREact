import React, { useMemo } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { useRouter, type Href } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import { Icon, type IconName } from "@/components/icons/Icon";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Button,
  EmptyState,
  Header,
  IconButton,
  LoadError,
  RowSkeleton,
  SectionHeading,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useFriendships, useNotifications, useRespondFriendRequest } from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { reportError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import type { AppNotification, Friendship } from "@/types/models";
import { fromNow } from "@/utils/datetime";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { copy } from "@/copy";

const LOOK: Record<AppNotification["type"], IconName> = {
  requestApproved: "doorOpen",
  requestRejected: "door",
  newRequest: "knock",
  eventReminder: "clock",
  eventLive: "live",
  eventCancelled: "close",
  eventUpdated: "edit",
  nearbyEvent: "place",
  friendRequest: "addPerson",
  friendAccepted: "isFriend",
  newFollower: "person",
  message: "chats",
  mention: "at",
  mediaLike: "heart",
  mediaComment: "chats",
  announcement: "announce",
  hostedAgain: "again",
  stillComing: "key",
  guestNews: "person",
  job: "check",
  doorAlert: "door",
  farewellNotes: "heart",
};

const FROM_PEOPLE: AppNotification["type"][] = [
  "newRequest",
  "guestNews",
  "friendRequest",
  "friendAccepted",
  "newFollower",
  "message",
  "mention",
];

/** One line in the list. Twelve likes on one photo are one piece of news. */
interface News {
  first: AppNotification;
  all: AppNotification[];
}
type Row = { type: "heading"; key: string; title: string } | { type: "news"; key: string; news: News };

const toRows = (list: AppNotification[]): Row[] => {
  const today: News[] = [];
  const earlier: News[] = [];
  const likes = new Map<string, News>();
  for (const n of list) {
    const isToday = new Date(n.createdAt).toDateString() === new Date().toDateString();
    const key = n.type === "mediaLike" && n.data.mediaId ? `${isToday}${n.data.mediaId}` : null;
    const same = key ? likes.get(key) : undefined;
    if (same) {
      same.all.push(n);
      continue;
    }
    const news = { first: n, all: [n] };
    if (key) likes.set(key, news);
    (isToday ? today : earlier).push(news);
  }
  const part = (title: string, items: News[]): Row[] =>
    items.length
      ? [
          { type: "heading", key: title, title },
          ...items.map((news) => ({ type: "news" as const, key: news.first.id, news })),
        ]
      : [];
  return [...part(copy.notifications.today, today), ...part(copy.notifications.earlier, earlier)];
};

const placeOf = ({ data: d }: AppNotification): Href | null => {
  if (d.chatId) return `/chat/${d.chatId}`;
  if (d.mediaId) return `/media/${d.mediaId}${d.eventId ? `?eventId=${d.eventId}` : ""}`;
  if (d.requestId && d.eventId) return `/event/${d.eventId}/requests`;
  if (d.eventId) return `/event/${d.eventId}`;
  return d.userId ? `/user/${d.userId}` : null;
};

const markRead = (items: AppNotification[]) =>
  items
    .filter((n) => !n.read)
    .forEach((n) =>
      getApi()
        .markNotificationRead(n.id)
        // Opening it matters more than the mark.
        .catch((e) => reportError(e, "marking a notification read")),
    );

/** A face in a circle, everything else in a square. */
function Picture({ item }: { item: AppNotification }) {
  if (FROM_PEOPLE.includes(item.type)) return <Avatar uri={item.imageUrl} name={item.title} />;
  if (item.type === "mediaLike" || item.type === "mediaComment")
    return (
      <Image
        source={{ uri: safeMediaUrl(item.imageUrl) ?? undefined }}
        style={{ width: 44, height: 44, borderRadius: 10 }}
        contentFit="cover"
        accessible={false}
      />
    );
  return <PartyPhoto coverUrl={item.imageUrl} width={44} height={44} style={{ borderRadius: 10 }} />;
}

/** Yes or no, without leaving the list. */
function FriendAnswer({ friendship, onDone }: { friendship: Friendship; onDone: () => void }) {
  const first = friendship.users[friendship.requestedBy]?.displayName.split(" ")[0] ?? copy.friends.someone;
  const respond = useRespondFriendRequest();
  const answer = useAction(
    async (accept: boolean) => {
      await respond.mutateAsync({ id: friendship.id, accept });
      onDone();
    },
    { title: copy.notifications.couldntAnswer },
  );
  return (
    <View className="flex-row gap-2 pb-3 pl-[82px]">
      <Button
        title={copy.common.beFriends}
        accessibilityLabel={copy.friends.beFriendsWith(first)}
        variant="success"
        size="sm"
        haptic="success"
        loading={answer.busy}
        onPress={() => answer.run(true)}
      />
      <Button
        title={copy.notifications.sayNo}
        accessibilityLabel={copy.friends.sayNoTo(first)}
        variant="secondary"
        size="sm"
        disabled={answer.busy}
        onPress={() => answer.run(false)}
      />
    </View>
  );
}

function NewsRow({
  news: { first: item, all },
  friendship,
}: {
  news: News;
  /** For a friend request: how it stands now, `null` when there is none anymore. */
  friendship?: Friendship | null;
}) {
  const router = useRouter();
  const unread = all.some((n) => !n.read);
  const place = placeOf(item);
  const body =
    all.length > 1
      ? copy.notifications.andOthers(all.length - 1)
      : friendship === null
        ? copy.notifications.nothingToAnswer
        : friendship?.status === "accepted"
          ? copy.notifications.friendsNow
          : item.body;
  const when = fromNow(item.createdAt);
  return (
    <View>
      <AnimatedPressable
        accessibilityLabel={[unread && copy.notifications.new, item.title, body, when].filter(Boolean).join(". ")}
        onPress={() => {
          markRead(all);
          if (place) router.push(place);
        }}
        pressScale={1}
        pressOpacity={0.6}
        className="flex-row items-start gap-5 px-5 py-3"
      >
        <View>
          <Picture item={item} />
          <View className="absolute -bottom-2 -right-2.5 rounded-xs bg-elevated p-1">
            <Icon name={LOOK[item.type]} size={18} />
          </View>
        </View>
        <View className="flex-1 gap-0.5">
          <AppText variant={unread ? "bodySemibold" : "body"} numberOfLines={3}>
            {item.title}
          </AppText>
          <AppText variant="caption" className={unread ? "text-ink" : undefined} numberOfLines={3}>
            {body}
          </AppText>
          <AppText variant="micro">{when}</AppText>
        </View>
        {unread ? <View className="mt-2 h-2.5 w-2.5 rounded-full bg-action" /> : null}
      </AnimatedPressable>
      {friendship?.status === "pending" ? <FriendAnswer friendship={friendship} onDone={() => markRead(all)} /> : null}
    </View>
  );
}

export default function Notifications() {
  const router = useRouter();
  const userId = useMyUserId();
  const { notifications, unreadCount, loading, error, retry } = useNotifications();
  const { friendships, loading: asking, error: unknown } = useFriendships();
  const rows = useMemo(() => toRows(notifications), [notifications]);
  const readAll = useAction(
    () => (userId ? getApi().markAllNotificationsRead(userId) : undefined),
    { title: copy.notifications.couldntMarkThemRead },
  );

  return (
    <View className="flex-1 bg-app">
      <Header
        title={copy.notifications.whatsNew}
        subtitle={loading || error ? undefined : unreadCount > 0 ? copy.notifications.youHaventSeen(unreadCount) : copy.notifications.youreAllCaughtUp}
        right={
          <View className="flex-row gap-2">
            {unreadCount > 0 ? (
              <IconButton
                icon="read"
                label={copy.notifications.markAllAsRead}
                loading={readAll.busy}
                onPress={() => readAll.run()}
              />
            ) : null}
            <IconButton icon="settings" label={copy.notifications.chooseWhatYouHear} onPress={() => router.push("/settings")} />
          </View>
        }
      />
      <FlashList
        data={rows}
        keyExtractor={(row) => row.key}
        getItemType={(row) => row.type}
        renderItem={({ item }) =>
          item.type === "heading" ? (
            <SectionHeading title={item.title} className="px-5 pb-1 pt-4" />
          ) : (
            <NewsRow
              news={item.news}
              friendship={
                item.news.first.type === "friendRequest" && !asking && !unknown
                  ? (friendships.find((f) => f.userIds.includes(item.news.first.data.userId ?? "")) ?? null)
                  : undefined
              }
            />
          )
        }
        extraData={friendships}
        maintainVisibleContentPosition={{ disabled: true }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListEmptyComponent={
          error ? (
            <LoadError error={error} onRetry={retry} />
          ) : loading ? (
            <View className="px-5">
              <RowSkeleton />
              <RowSkeleton />
              <RowSkeleton />
            </View>
          ) : (
            <EmptyState
              icon="bell"
              title={copy.notifications.allQuiet}
              message={copy.notifications.whenAHostAnswers}
            />
          )
        }
      />
    </View>
  );
}
