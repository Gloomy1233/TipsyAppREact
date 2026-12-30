import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { PartyDoor } from "@/components/door/PartyDoor";
import { Icon, type IconName } from "@/components/icons/Icon";
import type { AppNotification } from "@/types/models";
import { useAction } from "@/hooks/useAction";
import { useNotifications } from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { reportError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import { fromNow } from "@/utils/datetime";
import { safeMediaUrl } from "@/utils/mediaUrl";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Button,
  EmptyState,
  Header,
  LoadError,
  RowSkeleton,
} from "@/components/ui";
import { cn } from "@/utils/cn";

const LOOK: Partial<Record<AppNotification["type"], IconName>> = {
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
};

const FROM_PEOPLE: AppNotification["type"][] = [
  "newRequest",
  "friendRequest",
  "friendAccepted",
  "newFollower",
  "message",
  "mention",
];

/** A face in a circle, a party behind its door, a photo as a photo. */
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
  return (
    <View className="w-11 items-center">
      <PartyDoor coverUrl={item.imageUrl} width={42} height={54} />
    </View>
  );
}

function NotificationRow({ item }: { item: AppNotification }) {
  const router = useRouter();

  const open = () => {
    // Opening it matters more than the dot.
    if (!item.read)
      getApi()
        .markNotificationRead(item.id)
        .catch((e) => reportError(e, "marking a notification read"));
    const d = item.data;
    if (d.chatId) router.push(`/chat/${d.chatId}`);
    else if (d.mediaId)
      router.push(
        `/media/${d.mediaId}${d.eventId ? `?eventId=${d.eventId}` : ""}`,
      );
    else if (d.requestId && d.eventId) router.push(`/event/${d.eventId}/requests`);
    else if (d.eventId) router.push(`/event/${d.eventId}`);
    else if (d.userId) router.push(`/user/${d.userId}`);
  };

  return (
    <AnimatedPressable
      onPress={open}
      pressScale={1}
      pressOpacity={0.6}
      className={cn(
        "flex-row items-start gap-4 px-5 py-3.5",
        !item.read && "bg-brand-soft",
      )}
    >
      <View className="relative">
        <Picture item={item} />
        <View className="absolute -bottom-2 -right-2 rounded-xs bg-elevated p-1">
          <Icon name={LOOK[item.type] ?? "bell"} size={18} />
        </View>
      </View>
      <View className="flex-1">
        <AppText variant="bodyMedium" numberOfLines={2}>
          {item.title}
        </AppText>
        <AppText variant="caption" numberOfLines={2} className="mt-0.5">
          {item.body}
        </AppText>
        <AppText variant="micro" className="mt-1 text-ink-dim">
          {fromNow(item.createdAt)}
        </AppText>
      </View>
      {!item.read && (
        <View accessible accessibilityLabel="Unread" className="mt-2 h-2.5 w-2.5 rounded-full bg-action" />
      )}
    </AnimatedPressable>
  );
}

export default function Notifications() {
  const { notifications, unreadCount, loading, error, retry } = useNotifications();
  const userId = useMyUserId();
  const readAll = useAction(
    () => (userId ? getApi().markAllNotificationsRead(userId) : undefined),
    { title: "Couldn't mark them read" },
  );

  return (
    <View className="flex-1 bg-app">
      <Header
        title="Notifications"
        subtitle={
          loading || error ? undefined : unreadCount > 0 ? `${unreadCount} unread` : "All caught up"
        }
        right={
          unreadCount > 0 ? (
            <Button
              title="Read all"
              variant="ghost"
              size="sm"
              icon="read"
              loading={readAll.busy}
              onPress={() => readAll.run()}
            />
          ) : undefined
        }
      />
      <FlashList
        data={notifications}
        keyExtractor={(n) => n.id}
        renderItem={({ item }) => <NotificationRow item={item} />}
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
              title="Nothing yet"
              message="Approvals, friend requests and event updates will land here."
            />
          )
        }
      />
    </View>
  );
}
