import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList } from "@shopify/flash-list";
import { ChatFace } from "@/components/chat/ChatFace";
import { ChatsHero, useChatsPaint } from "@/components/chat/ChatsHero";
import { ChatPingOffer } from "@/components/pings/ChatPingOffer";
import { Icon } from "@/components/icons/Icon";
import {
  AnimatedPressable,
  AppText,
  Button,
  CountBadge,
  EmptyState,
  IconButton,
  LoadError,
  RowSkeleton,
  SegmentedControl,
} from "@/components/ui";
import { ClockBar } from "@/components/ui/ClockBar";
import { isMuted, titleOf, useChats, useTypingUsers } from "@/hooks/useChats";
import { useMyRequests } from "@/hooks/useEvents";
import { useMyUserId } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import type { Chat } from "@/types/models";
import { cn } from "@/utils/cn";
import { chatTimestamp } from "@/utils/datetime";
import { copy } from "@/copy";

/** Just let in: that chat is where you look next. */
const NEW_CHAT_MS = 2 * 24 * 3_600_000;
const firstName = (name: string) => name.split(" ")[0];

/** One chat. With something new in it, it stands up from the page. */
function ChatRow({ chat, open, beside }: { chat: Chat; open: boolean; beside: boolean }) {
  const router = useRouter();
  const { palette } = useTheme();
  const userId = useMyUserId();
  const unread = userId ? (chat.unread[userId] ?? 0) : 0;
  const muted = isMuted(chat, userId);
  const calls = unread > 0 && !muted;
  const title = titleOf(chat, userId);
  const typing = useTypingUsers(chat).map(firstName)[0];
  const last = chat.lastMessage;

  // In a group you want to know who said it. A line from the app itself has nobody.
  const author =
    !last || last.type === "system"
      ? ""
      : last.senderId === userId
        ? copy.chats.you
        : chat.type === "dm"
          ? ""
          : `${firstName(chat.participants[last.senderId]?.displayName ?? "Someone")}: `;
  const preview = typing ? copy.chats.isTyping(typing) : last ? `${author}${last.text}` : copy.chats.nobodyWroteYet;
  const when = last ? chatTimestamp(last.at) : "";

  return (
    <AnimatedPressable
      accessibilityLabel={[
        title,
        muted && copy.chats.muted,
        unread > 0 && copy.chats.countNewMessages(unread),
        preview,
        when,
      ]
        .filter(Boolean)
        .join(". ")}
      pressScale={1}
      pressOpacity={0.6}
      accessibilityState={{ selected: open }}
      onPress={() => (beside ? router.replace(`/chat/${chat.id}`) : router.push(`/chat/${chat.id}`))}
      className={cn(
        "flex-row items-center gap-3.5",
        calls ? "mx-3 my-1 rounded-xl border border-edge bg-surface px-[7px] py-3" : "px-5 py-2.5",
        open && "mx-3 rounded-xl bg-brand-soft px-2",
      )}
      style={calls ? palette.lift : undefined}
    >
      <ChatFace chat={chat} large />
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-2">
          <AppText variant="subheading" className="flex-1" numberOfLines={1}>
            {title}
          </AppText>
          {muted ? <Icon name="soundOff" size={16} paint={null} /> : null}
          <AppText variant="micro">{when}</AppText>
        </View>
        <View className="flex-row items-center gap-2">
          <AppText
            variant={typing || calls ? "captionMedium" : "caption"}
            className={typing ? "flex-1 text-brand" : calls ? "flex-1 text-ink" : "flex-1"}
            numberOfLines={calls ? 2 : 1}
          >
            {preview}
          </AppText>
          {/* Muted, the number is there to know, not to call. */}
          {muted ? unread > 0 ? <AppText variant="micro">{copy.chats.new(unread)}</AppText> : null : <CountBadge count={unread} />}
        </View>
      </View>
    </AnimatedPressable>
  );
}

const EMPTY = {
  all: {
    title: copy.chats.nothingSaidYet,
    message: copy.chats.everyPartyYoureIn,
  },
  people: { title: copy.chats.noOneToOne, message: copy.chats.findSomeoneYouKnow },
  parties: { title: copy.chats.noPartyChatsYet, message: copy.chats.theGroupChatOpens },
};

/** Every chat. Beside an open one it shows which, and the next takes its place. */
export function ChatList({ openId }: { openId?: string }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { chats, loading, error, retry } = useChats();
  const [tab, setTab] = useState<keyof typeof EMPTY>("all");
  const userId = useMyUserId();
  const wall = useChatsPaint();
  const waiting = useMemo(
    () => chats.filter((c) => !isMuted(c, userId) && !!userId && (c.unread[userId] ?? 0) > 0).length,
    [chats, userId],
  );

  // Every party has a chat from the first guest on. The ones where nobody wrote wait behind a button, but not a new one.
  const { requests } = useMyRequests();
  const justIn = useMemo(
    () => new Set(requests.filter((r) => r.status === "approved" && (r.answeredAt ?? 0) > Date.now() - NEW_CHAT_MS).map((r) => r.eventId)),
    [requests],
  );
  const [silentToo, setSilentToo] = useState(false);
  const { shown, silent } = useMemo(() => {
    const all = tab === "all" ? chats : chats.filter((c) => (c.type === "dm") === (tab === "people"));
    const spoken = all.filter((c) => c.lastMessage || c.id === openId || (!!c.eventId && justIn.has(c.eventId)));
    const silent = all.length - spoken.length;
    return silentToo || silent < 3 || spoken.length === 0 ? { shown: all, silent: 0 } : { shown: spoken, silent };
  }, [chats, tab, openId, silentToo, justIn]);

  return (
    <View className="flex-1 bg-app">
      <FlashList
        data={shown}
        keyExtractor={(c) => c.id}
        // A chat with news moves to the top, and the top is where you want to be.
        maintainVisibleContentPosition={{ disabled: true }}
        extraData={openId}
        renderItem={({ item }) => <ChatRow chat={item} open={item.id === openId} beside={!!openId} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 130 }}
        ListHeaderComponent={
          <View className="gap-4 pb-2">
            <ChatsHero waiting={chats.length > 0 ? waiting : null}>
              <IconButton icon="edit" label={copy.chats.writeToSomeone} look="glass" onPress={() => router.push("/search")} />
            </ChatsHero>
            <ChatPingOffer />
            <SegmentedControl
              className="mx-5"
              value={tab}
              onChange={setTab}
              options={[
                { value: "all", label: copy.chats.all },
                { value: "people", label: copy.common.people },
                { value: "parties", label: copy.chats.parties },
              ]}
            />
          </View>
        }
        ListFooterComponent={
          silent > 0 ? (
            <Button title={copy.chats.silentOnes(silent)} variant="secondary" size="sm" icon="chats" className="mx-5 mt-4 self-start" onPress={() => setSilentToo(true)} />
          ) : null
        }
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
              icon="chats"
              {...EMPTY[tab]}
              actionTitle={tab === "people" ? copy.chats.findPeople : copy.common.findAParty}
              onAction={() => router.push(tab === "people" ? "/search" : "/(tabs)/explore")}
            />
          )
        }
      />
      {/* The clock stands on the same wall when the page has gone up under it. */}
      <View pointerEvents="none" className="absolute inset-x-0 top-0" style={{ height: insets.top, backgroundColor: wall.wall }} />
      <ClockBar style={wall.on === "#FFFFFF" ? "light" : "dark"} animated />
    </View>
  );
}
