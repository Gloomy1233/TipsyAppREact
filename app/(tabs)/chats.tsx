import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList } from "@shopify/flash-list";
import { SquarePen } from "lucide-react-native";
import type { Chat } from "@/types/models";
import { useChats, useTypingUsers } from "@/hooks/useChats";
import { useMyUserId } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import { chatTimestamp } from "@/utils/datetime";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  EmptyState,
  IconButton,
  LoadError,
  RowSkeleton,
  SegmentedControl,
} from "@/components/ui";

function ChatRow({ chat }: { chat: Chat }) {
  const router = useRouter();
  const userId = useMyUserId();
  const unread = userId ? (chat.unread[userId] ?? 0) : 0;

  const other =
    chat.type === "dm"
      ? Object.entries(chat.participants).find(([id]) => id !== userId)?.[1]
      : null;
  const title = chat.type === "dm" ? (other?.displayName ?? "Chat") : (chat.name ?? "Group");
  const photo = chat.type === "dm" ? (other?.avatarUrl ?? null) : chat.photoUrl;

  const typingNames = useTypingUsers(chat).map((name) => name.split(" ")[0]);

  const preview = typingNames.length
    ? `${typingNames[0]} is typing…`
    : chat.lastMessage
      ? `${chat.lastMessage.senderId === userId ? "You: " : ""}${chat.lastMessage.text}`
      : "Say hi 👋";

  return (
    <AnimatedPressable
      pressScale={0.985}
      onPress={() => router.push(`/chat/${chat.id}`)}
      className="flex-row items-center gap-3 px-5 py-3"
    >
      <Avatar uri={photo} name={title} size="lg" />
      <View className="flex-1">
        <View className="flex-row items-center justify-between">
          <AppText variant="bodySemibold" className="flex-1" numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="micro">
            {chat.lastMessage ? chatTimestamp(chat.lastMessage.at) : ""}
          </AppText>
        </View>
        <View className="mt-0.5 flex-row items-center gap-2">
          {chat.type === "event" && (
            <AppText variant="micro" className="text-brand">
              🎉
            </AppText>
          )}
          <AppText
            variant="caption"
            className={
              typingNames.length
                ? "flex-1 text-brand"
                : unread > 0
                  ? "flex-1 text-ink font-sans-medium"
                  : "flex-1"
            }
            numberOfLines={1}
          >
            {preview}
          </AppText>
          {unread > 0 && (
            <View className="h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5">
              <AppText variant="micro" className="text-white font-sans-semibold">
                {unread > 99 ? "99+" : unread}
              </AppText>
            </View>
          )}
        </View>
      </View>
    </AnimatedPressable>
  );
}

export default function Chats() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette } = useTheme();
  const { chats, loading, error, retry } = useChats();
  const [tab, setTab] = useState<"all" | "dms" | "events">("all");

  const filtered = useMemo(() => {
    if (tab === "dms") return chats.filter((c) => c.type === "dm");
    if (tab === "events") return chats.filter((c) => c.type !== "dm");
    return chats;
  }, [chats, tab]);

  return (
    <View className="flex-1 bg-app" style={{ paddingTop: insets.top + 8 }}>
      <View className="flex-row items-center justify-between px-5 pb-3">
        <AppText variant="title">Messages</AppText>
        <IconButton onPress={() => router.push("/search")}>
          <SquarePen size={19} color={palette.ink} />
        </IconButton>
      </View>

      <View className="px-5 pb-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: "All" },
            { value: "dms", label: "Direct" },
            { value: "events", label: "Events" },
          ]}
        />
      </View>

      {loading ? (
        <View className="px-5">
          <RowSkeleton />
          <RowSkeleton />
          <RowSkeleton />
        </View>
      ) : error && chats.length === 0 ? (
        <LoadError error={error} onRetry={retry} />
      ) : (
        <FlashList
          data={filtered}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <ChatRow chat={item} />}
          contentContainerStyle={{ paddingBottom: 120 }}
          ListEmptyComponent={
            <EmptyState
              emoji="💬"
              title="No conversations yet"
              message="Join an event to unlock its group chat, or message someone from their profile."
            />
          }
        />
      )}
    </View>
  );
}
