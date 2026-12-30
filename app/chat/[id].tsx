import React, { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import { Icon } from "@/components/icons/Icon";
import type { Chat, Message } from "@/types/models";
import {
  useChat,
  useMarkRead,
  useMessages,
  useSendMessage,
  useTypingSignal,
  useTypingUsers,
} from "@/hooks/useChats";
import { useMyUserId } from "@/store/authStore";
import { useAction } from "@/hooks/useAction";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { getApi } from "@/services/api";
import { REACTION_EMOJIS } from "@/constants/events";
import { dayLabel } from "@/utils/datetime";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { ChatComposer } from "@/components/chat/ChatComposer";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  EmptyState,
  Header,
  KeyboardSpace,
  LoadError,
  NotAvailable,
  Sheet,
  Skeleton,
} from "@/components/ui";

function chatTitle(chat: Chat | null, userId: string | null | undefined) {
  if (!chat) return "Chat";
  if (chat.type === "dm") {
    const other = Object.entries(chat.participants).find(
      ([id]) => id !== userId,
    )?.[1];
    return other?.displayName ?? "Chat";
  }
  return chat.name ?? "Group chat";
}

type Row =
  | { kind: "day"; id: string; label: string }
  | { kind: "message"; id: string; message: Message; showSender: boolean };

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const userId = useMyUserId();
  const { chat, loading: chatLoading, error: chatError, retry: retryChat } = useChat(id);
  const { messages, loading, error, retry, loadOlder } = useMessages(chat?.id);
  useMarkRead(chat);
  const send = useSendMessage(id);
  const typing = useTypingSignal(chat?.id);
  const typingUsers = useTypingUsers(chat);
  const listRef = useRef<FlashListRef<Row>>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [reactTarget, setReactTarget] = useState<Message | null>(null);
  const keyboardHeight = useKeyboardHeight();
  const react = useAction(
    (messageId: string, emoji: string) =>
      userId && id ? getApi().toggleMessageReaction(id, messageId, userId, emoji) : undefined,
    { title: "Couldn't react" },
  );

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    let lastDay = "";
    let lastSender = "";
    for (const m of messages) {
      const day = dayLabel(m.createdAt);
      if (day !== lastDay) {
        out.push({ kind: "day", id: `day_${day}_${m.id}`, label: day });
        lastDay = day;
        lastSender = "";
      }
      out.push({
        kind: "message",
        id: m.id,
        message: m,
        showSender:
          m.senderId !== lastSender &&
          m.type !== "system" &&
          m.type !== "announcement",
      });
      if (m.type !== "system" && m.type !== "announcement") {
        lastSender = m.senderId;
      }
    }
    return out;
  }, [messages]);

  // The list stays put while older messages load above. It only follows a new
  // one when you wrote it or were already at the end, and the keyboard opening.
  const last = messages[messages.length - 1];
  const mineLast = last?.senderId === userId ? last?.id : null;
  useEffect(() => {
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(timer);
  }, [mineLast, keyboardHeight]);

  if (!chat && !chatLoading) {
    return (
      <NotAvailable
        title="This chat isn't here"
        message="You may have left the party, or it was removed."
        error={chatError}
        onRetry={retryChat}
      />
    );
  }

  /** Newest moment anyone else had the chat open. */
  const readUntil = Math.max(
    0,
    ...Object.entries(chat?.readAt ?? {})
      .filter(([pid]) => pid !== userId)
      .map(([, at]) => at),
  );

  const title = chatTitle(chat, userId);
  const otherId =
    chat?.type === "dm"
      ? chat.participantIds.find((pid) => pid !== userId)
      : null;

  return (
    <KeyboardSpace>
      <Header
        title={title}
        subtitle={
          typingUsers.length > 0
            ? `${typingUsers[0]} is typing…`
            : chat?.type === "event"
              ? "Event group chat"
              : undefined
        }
        right={
          chat ? (
            <AnimatedPressable
              onPress={() =>
                chat.type === "dm" && otherId
                  ? router.push(`/user/${otherId}`)
                  : chat.eventId
                    ? router.push(`/event/${chat.eventId}`)
                    : undefined
              }
            >
              {chat.type === "event" ? (
                <PartyPhoto coverUrl={chat.photoUrl} width={40} height={40} style={{ borderRadius: 10 }} />
              ) : (
                <Avatar
                  uri={
                    chat.type === "dm"
                      ? Object.entries(chat.participants).find(([pid]) => pid !== userId)?.[1]?.avatarUrl
                      : chat.photoUrl
                  }
                  name={title}
                  size="sm"
                />
              )}
            </AnimatedPressable>
          ) : undefined
        }
      />

      <FlashList
        ref={listRef}
        data={rows}
        keyExtractor={(r) => r.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) =>
          item.kind === "day" ? (
            <View className="my-3 items-center">
              <AppText variant="captionMedium">{item.label}</AppText>
            </View>
          ) : (
            <View className="px-4">
              <MessageBubble
                message={item.message}
                mine={item.message.senderId === userId}
                read={item.message.createdAt <= readUntil}
                showSender={item.showSender && chat?.type !== "dm"}
                onLongPress={() => setReactTarget(item.message)}
              />
            </View>
          )
        }
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 12 }}
        maintainVisibleContentPosition={{
          startRenderingFromBottom: true,
          autoscrollToBottomThreshold: 0.2,
        }}
        onStartReached={loadOlder}
        ListEmptyComponent={
          error ? (
            <LoadError error={error} onRetry={retry} />
          ) : loading || chatLoading ? (
            <View className="gap-3 px-4 pt-4">
              <Skeleton className="h-10 w-2/3 rounded-lg" />
              <Skeleton className="h-10 w-1/2 self-end rounded-lg" />
              <Skeleton className="h-10 w-3/5 rounded-lg" />
            </View>
          ) : (
            <EmptyState icon="chats" title="Say hi" message="Someone has to go first." />
          )
        }
      />

      <ChatComposer
        onSend={send.mutateAsync}
        onTyping={typing.onType}
        onStopTyping={typing.stop}
        replyTo={replyTo}
        onReply={setReplyTo}
      />

      <Sheet visible={!!reactTarget} onClose={() => setReactTarget(null)}>
        {reactTarget && (
          <View className="gap-5 pb-2">
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {REACTION_EMOJIS.map((emoji) => (
                  <AnimatedPressable
                    key={emoji}
                    accessibilityLabel={`React with ${emoji}`}
                    haptic="light"
                    pressScale={0.8}
                    onPress={() => {
                      react.run(reactTarget.id, emoji);
                      setReactTarget(null);
                    }}
                    className="h-12 w-12 items-center justify-center rounded-md bg-sunken"
                  >
                    <AppText style={{ fontSize: 24 }}>{emoji}</AppText>
                  </AnimatedPressable>
                ))}
              </View>
            </ScrollView>
            <AnimatedPressable
              onPress={() => {
                setReplyTo(reactTarget);
                setReactTarget(null);
              }}
              className="min-h-[52px] flex-row items-center gap-3 rounded-md bg-sunken px-4 py-3"
            >
              <Icon name="reply" size={22} />
              <AppText variant="bodyMedium">Reply</AppText>
              <AppText variant="caption" numberOfLines={1} className="flex-1">
                {reactTarget.text || "Media"}
              </AppText>
            </AnimatedPressable>
          </View>
        )}
      </Sheet>
    </KeyboardSpace>
  );
}
