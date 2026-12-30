import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList } from "@shopify/flash-list";
import { ChatFace } from "@/components/chat/ChatFace";
import { Icon } from "@/components/icons/Icon";
import {
  AnimatedPressable,
  AppText,
  CountBadge,
  EmptyState,
  IconButton,
  LoadError,
  RowSkeleton,
  SegmentedControl,
} from "@/components/ui";
import { isMuted, titleOf, useChats, useTypingUsers } from "@/hooks/useChats";
import { useMyUserId } from "@/store/authStore";
import type { Chat } from "@/types/models";
import { chatTimestamp } from "@/utils/datetime";
import { copy } from "@/copy";

const firstName = (name: string) => name.split(" ")[0];

function ChatRow({ chat }: { chat: Chat }) {
  const router = useRouter();
  const userId = useMyUserId();
  const unread = userId ? (chat.unread[userId] ?? 0) : 0;
  const muted = isMuted(chat, userId);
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
      onPress={() => router.push(`/chat/${chat.id}`)}
      className="flex-row items-center gap-3.5 px-5 py-2.5"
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
            variant={typing || (unread > 0 && !muted) ? "captionMedium" : "caption"}
            className={typing ? "flex-1 text-brand" : unread > 0 && !muted ? "flex-1 text-ink" : "flex-1"}
            numberOfLines={1}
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

export default function Chats() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { chats, loading, error, retry } = useChats();
  const [tab, setTab] = useState<keyof typeof EMPTY>("all");

  const shown = useMemo(
    () => (tab === "all" ? chats : chats.filter((c) => (c.type === "dm") === (tab === "people"))),
    [chats, tab],
  );

  return (
    <View className="flex-1 bg-app" style={{ paddingTop: insets.top + 10 }}>
      <View className="flex-row items-center gap-3 px-5 pb-3">
        <AppText variant="title" className="flex-1">
          {copy.chats.chats}
        </AppText>
        <IconButton icon="edit" label={copy.chats.writeToSomeone} onPress={() => router.push("/search")} />
      </View>
      <View className="px-5 pb-2">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: copy.chats.all },
            { value: "people", label: copy.common.people },
            { value: "parties", label: copy.chats.parties },
          ]}
        />
      </View>
      <FlashList
        data={shown}
        keyExtractor={(c) => c.id}
        // A chat with news moves to the top, and the top is where you want to be.
        maintainVisibleContentPosition={{ disabled: true }}
        renderItem={({ item }) => <ChatRow chat={item} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 130 }}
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
    </View>
  );
}
