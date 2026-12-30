import { useCallback, useEffect, useMemo, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { getApi, type SendMessageInput } from "@/services/api";
import type { Chat, Message } from "@/types/models";
import { useMyUserId } from "@/store/authStore";
import { useSubscription } from "./useSubscription";

/** Stable, so hooks that depend on the list don't rerun until it loads. */
const NONE: never[] = [];

export function useChats() {
  const userId = useMyUserId();
  const { data, loading } = useSubscription<Chat[]>(
    userId ? (cb) => getApi().subscribeChats(userId, cb) : null,
    [userId],
  );
  const chats = data ?? NONE;
  const totalUnread = useMemo(
    () =>
      userId
        ? chats.reduce((sum, c) => sum + (c.unread[userId] ?? 0), 0)
        : 0,
    [chats, userId],
  );
  return { chats, loading, totalUnread };
}

export function useChat(chatId: string | undefined) {
  const { chats, loading } = useChats();
  return {
    chat: chatId ? (chats.find((c) => c.id === chatId) ?? null) : null,
    loading,
  };
}

export function useMessages(chatId: string | undefined) {
  const userId = useMyUserId();
  const { data, loading } = useSubscription<Message[]>(
    chatId ? (cb) => getApi().subscribeMessages(chatId, cb) : null,
    [chatId],
  );

  // Mark read whenever new messages arrive while the screen is open.
  useEffect(() => {
    if (chatId && userId && data && data.length > 0) {
      getApi().markChatRead(chatId, userId);
    }
  }, [chatId, userId, data]);

  return { messages: data ?? [], loading };
}

export function useSendMessage(chatId: string | undefined) {
  const userId = useMyUserId();
  return useMutation({
    mutationFn: (input: Omit<SendMessageInput, "chatId">) =>
      getApi().sendMessage(userId!, { ...input, chatId: chatId! }),
  });
}

/** Debounced typing indicator broadcaster. */
export function useTypingSignal(chatId: string | undefined) {
  const userId = useMyUserId();
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useRef(false);

  const onType = useCallback(() => {
    if (!chatId || !userId) return;
    if (!active.current) {
      active.current = true;
      getApi().setTyping(chatId, userId, true);
    }
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(() => {
      active.current = false;
      getApi().setTyping(chatId, userId, false);
    }, 2500);
  }, [chatId, userId]);

  useEffect(
    () => () => {
      if (timeout.current) clearTimeout(timeout.current);
      if (active.current && chatId && userId) {
        getApi().setTyping(chatId, userId, false);
      }
    },
    [chatId, userId],
  );

  return onType;
}

/** Who (other than me) is typing in a chat right now. */
export function useTypingUsers(chat: Chat | null): string[] {
  const userId = useMyUserId();
  return useMemo(() => {
    if (!chat || !userId) return [];
    const cutoff = Date.now() - 6000;
    return Object.entries(chat.typing)
      .filter(([id, at]) => id !== userId && at > cutoff)
      .map(([id]) => chat.participants[id]?.displayName ?? "Someone");
  }, [chat, userId]);
}

export function useEnsureDm() {
  const userId = useMyUserId();
  return useMutation({
    mutationFn: (otherUserId: string) =>
      getApi().ensureDmChat(userId!, otherUserId),
  });
}
