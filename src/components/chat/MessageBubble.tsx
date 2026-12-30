import React from "react";
import { Linking, View } from "react-native";
import { Image } from "expo-image";
import { Icon } from "@/components/icons/Icon";
import type { Message } from "@/types/models";
import { reportError } from "@/services/errors";
import { shortTime } from "@/utils/datetime";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { useTheme } from "@/theme/ThemeProvider";
import { AnimatedPressable, AppText, Avatar } from "@/components/ui";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";

export interface MessageBubbleProps {
  message: Message;
  mine: boolean;
  /** Someone else has seen it. */
  read: boolean;
  /** Show who wrote it: group chats, the first message of a run. */
  showSender: boolean;
  /** Reactions, reply, copy, report. */
  onMenu: () => void;
  onOpenPhoto: (url: string) => void;
}

const LINK = /(https?:\/\/[^\s]+)/g;

/** The words, with any address in them ready to open. */
function Words({ text, className }: { text: string; className?: string }) {
  const parts = text.split(LINK);
  return (
    <AppText className={className}>
      {parts.map((part, i) =>
        // `split` puts what matched at every second place.
        i % 2 ? (
          <AppText
            key={i}
            accessibilityRole="link"
            className={cn("underline", className)}
            onPress={() => Linking.openURL(part).catch((e) => reportError(e, "opening a link"))}
          >
            {part}
          </AppText>
        ) : (
          part
        ),
      )}
    </AppText>
  );
}

/** What stands in for a message that has no words. */
export const messageText = (m: Message): string =>
  m.text || (m.type === "video" ? copy.messageBubble.video : m.mediaUrl ? copy.messageBubble.photo : copy.common.message);

export function MessageBubble({
  message,
  mine,
  read,
  showSender,
  onMenu,
  onOpenPhoto,
}: MessageBubbleProps) {
  const { palette } = useTheme();
  const reactions = Object.entries(message.reactions).filter(([, users]) => users.length > 0);
  const time = shortTime(message.createdAt);

  if (message.type === "system") {
    return (
      <AppText variant="caption" className="my-2 px-6 text-center">
        {message.text}
      </AppText>
    );
  }

  if (message.type === "announcement") {
    return (
      <View accessible className="my-2 gap-1 rounded-lg bg-brand-soft p-4">
        <View className="flex-row items-center gap-2">
          <Icon name="announce" size={20} />
          <AppText variant="captionMedium" className="flex-1 text-brand">
            {copy.messageBubble.fromTheHost}
          </AppText>
          <AppText variant="micro" className="text-ink-dim">
            {time}
          </AppText>
        </View>
        <AppText variant="bodyMedium">{message.text}</AppText>
      </View>
    );
  }

  const photo = message.type === "image" ? safeMediaUrl(message.mediaUrl) : null;
  const status = message.pending ? copy.messageBubble.sending : read ? copy.messageBubble.read : copy.messageBubble.sent;
  const ink = mine ? "text-on-paint" : undefined;

  const stamp = (onPhoto: boolean) => (
    <View
      className={cn(
        "flex-row items-center gap-1",
        onPhoto && "absolute bottom-2 right-2 rounded-xs bg-black/55 px-2 py-0.5",
      )}
    >
      <AppText variant="micro" className={onPhoto ? "text-white" : mine ? "text-on-paint/75" : undefined}>
        {time}
      </AppText>
      {mine ? (
        <Icon
          name={message.pending ? "clock" : read ? "read" : "check"}
          size={16}
          color={onPhoto ? palette.onPhoto : palette.onPaint}
          paint={null}
        />
      ) : null}
    </View>
  );

  return (
    <View className={cn("my-0.5 max-w-[84%] flex-row items-end gap-2", mine ? "self-end" : "self-start")}>
      {mine ? null : showSender ? (
        <Avatar uri={message.sender.avatarUrl} name={message.sender.displayName} size="xs" />
      ) : (
        <View style={{ width: 28 }} />
      )}

      <View className="shrink">
        {!mine && showSender ? (
          <AppText variant="captionMedium" className="mb-0.5 ml-3 text-brand" importantForAccessibility="no">
            {message.sender.displayName}
          </AppText>
        ) : null}
        <AnimatedPressable
          accessibilityLabel={[
            copy.messageBubble.whoSaid(mine, message.sender.displayName, messageText(message)),
            message.replyTo && copy.messageBubble.answers(message.replyTo.senderName, message.replyTo.text),
            time,
            mine && status,
            ...reactions.map(([emoji, users]) => `${users.length} ${emoji}`),
          ]
            .filter(Boolean)
            .join(". ")}
          accessibilityActions={[{ name: "longpress", label: copy.messageBubble.reactReplyAndMore }]}
          onAccessibilityAction={onMenu}
          onPress={photo ? () => onOpenPhoto(photo) : undefined}
          onLongPress={onMenu}
          delayLongPress={250}
          pressScale={0.98}
          className={cn(
            "overflow-hidden rounded-lg",
            mine ? "rounded-br-[4px] bg-brand" : "rounded-bl-[4px] border border-line bg-surface",
          )}
        >
          {message.replyTo ? (
            <View className={cn("mx-2 mt-2 rounded-sm px-2.5 py-1.5", mine ? "bg-on-paint/10" : "bg-brand-soft")}>
              <AppText variant="micro" className={mine ? "text-on-paint" : "text-brand"}>
                {message.replyTo.senderName}
              </AppText>
              <AppText variant="caption" numberOfLines={1} className={ink}>
                {message.replyTo.text}
              </AppText>
            </View>
          ) : null}
          {photo ? (
            <View className={message.replyTo ? "mt-2" : undefined}>
              <Image
                source={{ uri: photo }}
                style={{ width: 240, aspectRatio: message.mediaAspectRatio ?? 1 }}
                contentFit="cover"
                recyclingKey={message.id}
                accessible={false}
              />
              {message.text ? null : stamp(true)}
            </View>
          ) : null}
          {message.text || !photo ? (
            <View className="flex-row flex-wrap items-end justify-end gap-x-2 px-3.5 py-2.5">
              <Words text={messageText(message)} className={cn("grow", ink)} />
              {stamp(false)}
            </View>
          ) : null}
        </AnimatedPressable>

        {reactions.length > 0 ? (
          <AnimatedPressable
            accessibilityLabel={copy.messageBubble.seeWhoReacted}
            onPress={onMenu}
            hitSlop={12}
            className={cn("-mt-1.5 flex-row flex-wrap gap-1", mine ? "mr-2 self-end justify-end" : "ml-2 self-start")}
          >
            {reactions.map(([emoji, users]) => (
              <View
                key={emoji}
                className="flex-row items-center gap-1 rounded-xs border border-line-strong bg-elevated px-1.5 py-0.5"
              >
                <AppText className="text-[13px] leading-[18px]">{emoji}</AppText>
                {users.length > 1 ? (
                  <AppText variant="micro" className="text-ink-dim">
                    {users.length}
                  </AppText>
                ) : null}
              </View>
            ))}
          </AnimatedPressable>
        ) : null}
      </View>
    </View>
  );
}
