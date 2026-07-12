import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import type { Chat, Message } from "@/types/models";
import {
  useChat,
  useMessages,
  useSendMessage,
  useTypingSignal,
  useTypingUsers,
} from "@/hooks/useChats";
import { useMyUserId } from "@/store/authStore";
import { getApi } from "@/services/api";
import { REACTION_EMOJIS } from "@/constants/events";
import { dayLabel } from "@/utils/datetime";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { ChatComposer } from "@/components/chat/ChatComposer";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Header,
  Sheet,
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
  const { chat } = useChat(id);
  const { messages } = useMessages(id);
  const send = useSendMessage(id);
  const onType = useTypingSignal(id);
  const typingUsers = useTypingUsers(chat);
  const listRef = useRef<FlashListRef<Row>>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [reactTarget, setReactTarget] = useState<Message | null>(null);

  // Build rows with day separators + sender grouping.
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

  useEffect(() => {
    if (rows.length > 0) {
      // scroll to latest whenever a message lands
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    }
  }, [rows.length]);

  const title = chatTitle(chat, userId);
  const otherId =
    chat?.type === "dm"
      ? chat.participantIds.find((pid) => pid !== userId)
      : null;

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-app"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={0}
    >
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
              <Avatar
                uri={
                  chat.type === "dm"
                    ? (Object.entries(chat.participants).find(
                        ([pid]) => pid !== userId,
                      )?.[1]?.avatarUrl ?? null)
                    : chat.photoUrl
                }
                name={title}
                size="sm"
              />
            </AnimatedPressable>
          ) : undefined
        }
      />

      <FlashList
        ref={listRef}
        data={rows}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) =>
          item.kind === "day" ? (
            <View className="my-3 items-center">
              <View className="rounded-full bg-sunken px-3.5 py-1">
                <AppText variant="micro">{item.label}</AppText>
              </View>
            </View>
          ) : (
            <View className="px-4">
              <MessageBubble
                message={item.message}
                mine={item.message.senderId === userId}
                showSender={item.showSender && chat?.type !== "dm"}
                onLongPress={() => setReactTarget(item.message)}
                onPressImage={() => {}}
              />
            </View>
          )
        }
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 12 }}
      />

      <ChatComposer
        onSend={(input) => send.mutate(input)}
        onTyping={onType}
        replyTo={replyTo}
        onClearReply={() => setReplyTo(null)}
      />

      {/* Reaction / actions sheet */}
      <Sheet visible={!!reactTarget} onClose={() => setReactTarget(null)}>
        {reactTarget && (
          <View className="gap-5 pb-2">
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {REACTION_EMOJIS.map((emoji) => (
                  <AnimatedPressable
                    key={emoji}
                    haptic="light"
                    pressScale={0.8}
                    onPress={() => {
                      if (userId && id) {
                        getApi().toggleMessageReaction(
                          id,
                          reactTarget.id,
                          userId,
                          emoji,
                        );
                      }
                      setReactTarget(null);
                    }}
                    className="h-12 w-12 items-center justify-center rounded-full bg-sunken"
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
              className="flex-row items-center gap-3 rounded-md bg-sunken px-4 py-3.5"
            >
              <AppText variant="bodyMedium">↩️ Reply</AppText>
              <AppText variant="caption" numberOfLines={1} className="flex-1">
                {reactTarget.text || "Media"}
              </AppText>
            </AnimatedPressable>
          </View>
        )}
      </Sheet>
    </KeyboardAvoidingView>
  );
}
