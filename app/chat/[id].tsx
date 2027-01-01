import React, { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { ChatComposer } from "@/components/chat/ChatComposer";
import { ChatList } from "@/components/chat/ChatList";
import { ChatsBeside } from "@/components/chat/ChatsBeside";
import { ChatFace } from "@/components/chat/ChatFace";
import { PartyWall, PersonWall } from "@/components/chat/ChatWall";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { MessageMenu } from "@/components/chat/MessageMenu";
import { ReportSheet } from "@/components/social/ReportSheet";
import {
  AppText,
  EmptyState,
  Header,
  IconButton,
  KeyboardSpace,
  LoadError,
  Menu,
  NotAvailable,
  PhotoViewer,
  Skeleton,
  useToast,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import {
  isMuted,
  partnerOf,
  titleOf,
  useChat,
  useMarkRead,
  useMessages,
  useSendMessage,
  useTypingSignal,
  useTypingUsers,
} from "@/hooks/useChats";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { Message } from "@/types/models";
import { dayLabel } from "@/utils/datetime";
import { copy } from "@/copy";

type Row =
  | { kind: "day"; id: string; label: string }
  | { kind: "message"; id: string; message: Message; showSender: boolean };

/** The app and the host's announcements speak for everyone, so they have no sender. */
const isVoice = (m: Message) => m.type !== "system" && m.type !== "announcement";

const toRows = (messages: Message[]): Row[] => {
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
    out.push({ kind: "message", id: m.id, message: m, showSender: m.senderId !== lastSender && isVoice(m) });
    lastSender = isVoice(m) ? m.senderId : "";
  }
  return out;
};

/** One chat, with the others beside it in a wide window. */
export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ChatsBeside list={<ChatList openId={id} />} alone="chat">
      {/* Another chat starts afresh: its own draft, its own place in the list. */}
      <OneChat key={id} id={id} />
    </ChatsBeside>
  );
}

function OneChat({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const userId = useMyUserId();
  const { chat, loading: chatLoading, error: chatError, retry: retryChat } = useChat(id);
  const { messages, loading, error, retry, loadOlder } = useMessages(chat?.id);
  useMarkRead(chat);
  const send = useSendMessage(id);
  const typing = useTypingSignal(chat?.id);
  const typingUsers = useTypingUsers(chat);
  const listRef = useRef<FlashListRef<Row>>(null);
  const keyboardHeight = useKeyboardHeight();

  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [chosen, setChosen] = useState<Message | null>(null);
  const [open, setOpen] = useState<"message" | "chat" | "report" | null>(null);
  const [reported, setReported] = useState<{ target: "user" | "message"; id: string } | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  const react = useAction(
    (messageId: string, emoji: string) =>
      userId && id ? getApi().toggleMessageReaction(id, messageId, userId, emoji) : undefined,
    { title: copy.chat.couldntReact },
  );
  const mute = useAction(
    async (muted: boolean) => {
      if (!userId || !id) return;
      await getApi().setChatMuted(id, userId, muted);
      toast.show("info", muted ? copy.chat.mutedNewMessagesStay : copy.chat.youllHearAboutNew);
    },
    { title: copy.chat.couldntChangeThat },
  );

  const rows = useMemo(() => toRows(messages), [messages]);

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
        title={copy.chat.thisChatIsntHere}
        message={copy.chat.youMayHaveLeft}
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

  const other = chat && partnerOf(chat, userId);
  const muted = !!chat && isMuted(chat, userId);
  const title = chat ? titleOf(chat, userId) : "";
  const seeSubject = () => {
    if (other) router.push(`/user/${other.id}`);
    else if (chat?.eventId) router.push(`/event/${chat.eventId}`);
  };
  const report = (target: "user" | "message", targetId: string) => {
    setReported({ target, id: targetId });
    setOpen("report");
  };
  const subtitle = typingUsers.length
    ? copy.chat.isTyping(typingUsers[0].split(" ")[0])
    : [
        chat && !other && copy.common.countPeople(chat.participantIds.length),
        muted && copy.chat.muted,
      ]
        .filter(Boolean)
        .join(", ");

  const top = chat ? (
    <Header
      title={title}
      subtitle={subtitle || undefined}
      // A party's photo is behind it all already.
      face={other ? <ChatFace chat={chat} /> : undefined}
      onTitlePress={seeSubject}
      titleHint={other ? copy.common.opensTheirProfile : copy.chat.opensTheParty}
      transparent={!other}
      className={other ? "bg-transparent" : undefined}
      right={
        <IconButton icon="more" label={copy.chat.moreAboutThisChat} look={other ? "plain" : "glass"} onPress={() => setOpen("chat")} />
      }
    />
  ) : null;

  return (
    <KeyboardSpace>
      {!chat ? (
        <Header />
      ) : other ? (
        <PersonWall name={title}>{top}</PersonWall>
      ) : (
        <PartyWall photoUrl={chat.photoUrl} seed={chat.eventId ?? undefined}>
          {top}
        </PartyWall>
      )}

      <FlashList
        ref={listRef}
        data={rows}
        keyExtractor={(r) => r.id}
        getItemType={(r) => r.kind}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) =>
          item.kind === "day" ? (
            <AppText variant="captionMedium" className="my-3 text-center">
              {item.label}
            </AppText>
          ) : (
            <View className="px-4">
              <MessageBubble
                message={item.message}
                mine={item.message.senderId === userId}
                read={item.message.createdAt <= readUntil}
                showSender={item.showSender && !other}
                onMenu={() => {
                  setChosen(item.message);
                  setOpen("message");
                }}
                onOpenPhoto={setPhoto}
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
            <View key="loading" accessible accessibilityLabel={copy.chat.loadingTheChat} className="gap-3 px-4 pt-4">
              <Skeleton className="h-10 w-2/3 rounded-lg" />
              <Skeleton className="h-10 w-1/2 self-end rounded-lg" />
              <Skeleton className="h-10 w-3/5 rounded-lg" />
            </View>
          ) : (
            <EmptyState icon="chats" title={copy.chat.sayHi} message={copy.chat.someoneHasToGo} />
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

      <MessageMenu
        // The live one, so a reaction shows while the sheet is open.
        message={messages.find((m) => m.id === chosen?.id) ?? chosen}
        chat={chat}
        visible={open === "message"}
        onClose={() => setOpen(null)}
        onReact={(emoji) => chosen && react.run(chosen.id, emoji)}
        onReply={() => setReplyTo(chosen)}
        onReport={() => chosen && report("message", chosen.id)}
      />
      <Menu
        visible={open === "chat"}
        onClose={() => setOpen(null)}
        label={copy.chat.moreAboutThisChat}
        items={[
          { icon: other ? "person" : "door", title: other ? copy.chat.seeTheirProfile : copy.chat.seeTheParty, onPress: seeSubject },
          muted
            ? { icon: "soundOn", title: copy.chat.unmute, onPress: () => mute.run(false) }
            : {
                icon: "soundOff",
                title: copy.chat.mute,
                subtitle: copy.chat.noNotificationsAndIt,
                onPress: () => mute.run(true),
              },
          !!other && {
            icon: "flag",
            title: copy.chat.report(other.displayName.split(" ")[0]),
            subtitle: copy.common.onlyTipsySeesIt,
            onPress: () => report("user", other.id),
          },
        ]}
      />
      {reported ? (
        <ReportSheet
          target={reported.target}
          id={reported.id}
          visible={open === "report"}
          onClose={() => setOpen(null)}
        />
      ) : null}
      <PhotoViewer url={photo} label={copy.chat.photoFromTheChat} onClose={() => setPhoto(null)} />
    </KeyboardSpace>
  );
}
