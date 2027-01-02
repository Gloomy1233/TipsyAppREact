import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { getApi, type SendMessageInput } from "@/services/api";
import type { Chat, Message } from "@/types/models";
import { reportError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import { useSubscription } from "./useSubscription";
import { copy } from "@/copy";

/** Stable, so hooks that depend on the list don't rerun until it loads. */
const NONE: never[] = [];

export const isMuted = (chat: Chat, userId: string | null | undefined) =>
  !!userId && chat.mutedBy.includes(userId);

export function useChats() {
  const userId = useMyUserId();
  const { data, loading, error, retry } = useSubscription<Chat[]>(
    userId ? (cb, onError) => getApi().subscribeChats(userId, cb, onError) : null,
    [userId],
  );
  const chats = data ?? NONE;
  /** How many chats have something new, not how many messages: one busy group would drown the rest. */
  const totalUnread = useMemo(
    () => (userId ? chats.filter((c) => !isMuted(c, userId) && (c.unread[userId] ?? 0) > 0).length : 0),
    [chats, userId],
  );
  return { chats, loading, error, retry, totalUnread };
}

/** The other person in a direct chat. */
export const partnerOf = (chat: Chat, userId: string | null | undefined) => {
  if (chat.type !== "dm") return null;
  const id = chat.participantIds.find((pid) => pid !== userId);
  return id ? { ...(chat.participants[id] ?? { displayName: copy.chats.someoneWhoLeft, avatarUrl: null }), id } : null;
};

export const titleOf = (chat: Chat, userId: string | null | undefined): string =>
  partnerOf(chat, userId)?.displayName ?? chat.name ?? copy.common.partyChat;

export function useChat(chatId: string | undefined) {
  const { chats, ...rest } = useChats();
  return {
    chat: chatId ? (chats.find((c) => c.id === chatId) ?? null) : null,
    ...rest,
  };
}

const PAGE = 50;

/** The newest messages, oldest first. `loadOlder` adds a page at the top. */
export function useMessages(chatId: string | undefined) {
  const [count, setCount] = useState(PAGE);
  const { data, ...rest } = useSubscription<Message[]>(
    chatId ? (cb, onError) => getApi().subscribeMessages(chatId, count, cb, onError) : null,
    [chatId, count],
    { keep: true },
  );
  const messages = data ?? NONE;
  const hasOlder = messages.length >= count;
  const loadOlder = useCallback(() => {
    if (hasOlder && !rest.loading) setCount((n) => n + PAGE);
  }, [hasOlder, rest.loading]);
  return { messages, loadOlder, ...rest };
}

const READ_EVERY_MS = 1000;

/**
 * Marks a chat read while it is open. Follows the chat and not the messages:
 * the server counts a message as unread a moment after it has arrived.
 */
export function useMarkRead(chat: Chat | null) {
  const userId = useMyUserId();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatId = chat?.id;
  const last = chat?.lastMessage;
  const unread =
    !!chat &&
    !!userId &&
    ((chat.unread[userId] ?? 0) > 0 ||
      (!!last && last.senderId !== userId && last.at > (chat.readAt[userId] ?? 0)));

  useEffect(() => {
    if (!unread || !chatId || !userId || timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      getApi()
        .markChatRead(chatId, userId)
        .catch((e) => reportError(e, "marking a chat read"));
    }, READ_EVERY_MS);
  }, [unread, chatId, userId, last?.at]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    },
    [chatId],
  );
}

export function useSendMessage(chatId: string | undefined) {
  const userId = useMyUserId();
  return useMutation({
    mutationFn: (input: Omit<SendMessageInput, "chatId">) =>
      getApi().sendMessage(userId!, { ...input, chatId: chatId! }),
  });
}

const TYPING_REPEAT_MS = 3000;
const TYPING_LASTS_MS = 6000;

/** Tells the others I'm typing: again every few seconds, because it fades. */
export function useTypingSignal(chatId: string | undefined) {
  const userId = useMyUserId();
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sentAt = useRef(0);

  const send = useCallback(
    (typing: boolean) => {
      if (!chatId || !userId) return;
      sentAt.current = typing ? Date.now() : 0;
      getApi()
        .setTyping(chatId, userId, typing)
        .catch((e) => reportError(e, "typing"));
    },
    [chatId, userId],
  );

  const stop = useCallback(() => {
    if (stopTimer.current) clearTimeout(stopTimer.current);
    if (sentAt.current) send(false);
  }, [send]);

  const onType = useCallback(() => {
    if (Date.now() - sentAt.current > TYPING_REPEAT_MS) send(true);
    if (stopTimer.current) clearTimeout(stopTimer.current);
    stopTimer.current = setTimeout(stop, 2500);
  }, [send, stop]);

  useEffect(() => stop, [stop]);

  return { onType, stop };
}

/** Who (other than me) is typing in a chat right now. */
export function useTypingUsers(chat: Chat | null): string[] {
  const userId = useMyUserId();
  const [now, setNow] = useState(Date.now);
  const latest = Math.max(
    0,
    ...Object.entries(chat?.typing ?? {})
      .filter(([id]) => id !== userId)
      .map(([, at]) => at),
  );

  // Look again when it should have faded, in case "stopped" never arrives.
  useEffect(() => {
    setNow(Date.now());
    const left = latest + TYPING_LASTS_MS - Date.now();
    if (left <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), left + 50);
    return () => clearTimeout(timer);
  }, [latest]);

  return useMemo(() => {
    if (!chat || !userId) return NONE;
    return Object.entries(chat.typing)
      .filter(([id, at]) => id !== userId && at > now - TYPING_LASTS_MS)
      .map(([id]) => chat.participants[id]?.displayName ?? copy.chats.someone);
  }, [chat, userId, now]);
}
