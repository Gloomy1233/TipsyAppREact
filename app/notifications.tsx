import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { CheckCheck } from "lucide-react-native";
import type { AppNotification } from "@/types/models";
import { useAction } from "@/hooks/useAction";
import { useNotifications } from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { reportError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import { fromNow } from "@/utils/datetime";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  EmptyState,
  Header,
  LoadError,
  RowSkeleton,
} from "@/components/ui";
import { cn } from "@/utils/cn";

const typeEmoji: Partial<Record<AppNotification["type"], string>> = {
  requestApproved: "🎊",
  requestRejected: "😕",
  newRequest: "✋",
  eventReminder: "⏰",
  eventLive: "🔴",
  eventCancelled: "🚫",
  eventUpdated: "✏️",
  nearbyEvent: "📍",
  friendRequest: "🤝",
  friendAccepted: "🎉",
  newFollower: "➕",
  message: "💬",
  mention: "@",
  mediaLike: "❤️",
  mediaComment: "💭",
  announcement: "📢",
};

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
      pressScale={0.985}
      className={cn(
        "flex-row items-start gap-3 px-5 py-3.5",
        !item.read && "bg-brand-soft/40",
      )}
    >
      <View className="relative">
        <Avatar uri={item.imageUrl} name={item.title} size="md" />
        <View className="absolute -bottom-1 -right-1 h-5 w-5 items-center justify-center rounded-full bg-app">
          <AppText style={{ fontSize: 11 }}>
            {typeEmoji[item.type] ?? "🔔"}
          </AppText>
        </View>
      </View>
      <View className="flex-1">
        <AppText variant="bodyMedium" numberOfLines={2}>
          {item.title}
        </AppText>
        <AppText variant="caption" numberOfLines={2} className="mt-0.5">
          {item.body}
        </AppText>
        <AppText variant="micro" className="mt-1">
          {fromNow(item.createdAt)}
        </AppText>
      </View>
      {!item.read && <View className="mt-2 h-2.5 w-2.5 rounded-full bg-brand" />}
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
  const { palette } = useTheme();

  return (
    <View className="flex-1 bg-app">
      <Header
        title="Notifications"
        subtitle={
          loading || error ? undefined : unreadCount > 0 ? `${unreadCount} unread` : "All caught up"
        }
        right={
          unreadCount > 0 ? (
            <AnimatedPressable
              disabled={readAll.busy}
              onPress={() => readAll.run()}
              className="flex-row items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2"
            >
              <CheckCheck size={14} color={palette.brand} />
              <AppText variant="captionMedium" className="text-brand">
                Read all
              </AppText>
            </AnimatedPressable>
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
              emoji="🔕"
              title="Nothing yet"
              message="Approvals, friend requests and event updates will land here."
            />
          )
        }
      />
    </View>
  );
}
