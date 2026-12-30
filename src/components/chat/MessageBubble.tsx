import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { Icon } from "@/components/icons/Icon";
import type { Message } from "@/types/models";
import { shortTime } from "@/utils/datetime";
import { useTheme } from "@/theme/ThemeProvider";
import { AnimatedPressable, AppText, Avatar } from "@/components/ui";
import { cn } from "@/utils/cn";

export interface MessageBubbleProps {
  message: Message;
  mine: boolean;
  /** Someone else has seen it. */
  read: boolean;
  /** Show sender avatar+name (group chats, first message of a run). */
  showSender: boolean;
  onLongPress?: () => void;
}

export function MessageBubble({
  message,
  mine,
  read,
  showSender,
  onLongPress,
}: MessageBubbleProps) {
  const { palette } = useTheme();
  const reactions = Object.entries(message.reactions).filter(
    ([, users]) => users.length > 0,
  );

  if (message.type === "system") {
    return (
      <View className="my-2 items-center">
        <AppText variant="caption" className="px-6 text-center">
          {message.text}
        </AppText>
      </View>
    );
  }

  if (message.type === "announcement") {
    return (
      <View className="my-2 rounded-lg bg-brand-soft p-3.5">
        <View className="mb-1 flex-row items-center gap-2">
          <Icon name="announce" size={20} />
          <AppText variant="captionMedium" className="text-brand">
            Host announcement
          </AppText>
        </View>
        <AppText variant="bodyMedium">{message.text}</AppText>
        <AppText variant="micro" className="mt-1 self-end text-ink-dim">
          {shortTime(message.createdAt)}
        </AppText>
      </View>
    );
  }

  return (
    <View
      className={cn(
        "my-0.5 max-w-[82%] flex-row items-end gap-2",
        mine ? "self-end" : "self-start",
      )}
    >
      {!mine && showSender ? (
        <Avatar
          uri={message.sender.avatarUrl}
          name={message.sender.displayName}
          size="xs"
        />
      ) : !mine ? (
        <View style={{ width: 28 }} />
      ) : null}

      <View className="shrink">
        {!mine && showSender && (
          <AppText variant="micro" className="mb-0.5 ml-3 text-brand">
            {message.sender.displayName}
          </AppText>
        )}
        <AnimatedPressable
          onLongPress={onLongPress}
          pressScale={0.98}
          delayLongPress={250}
        >
          <View
            className={cn(
              "overflow-hidden rounded-lg",
              mine
                ? "bg-brand rounded-br-[4px]"
                : "bg-surface border border-line rounded-bl-[4px]",
            )}
          >
            {message.mediaUrl && message.type === "image" && (
              <Image
                source={{ uri: message.mediaUrl }}
                style={{
                  width: 220,
                  aspectRatio: message.mediaAspectRatio ?? 1,
                }}
                contentFit="cover"
                recyclingKey={message.id}
              />
            )}
            {message.replyTo && (
              <View
                className={cn(
                  "mx-2 mt-2 rounded-sm px-2.5 py-1.5",
                  mine ? "bg-on-paint/10" : "bg-brand-soft",
                )}
              >
                <AppText
                  variant="micro"
                  className={mine ? "text-on-paint" : "text-brand"}
                >
                  {message.replyTo.senderName}
                </AppText>
                <AppText
                  variant="caption"
                  numberOfLines={1}
                  className={mine ? "text-on-paint" : undefined}
                >
                  {message.replyTo.text}
                </AppText>
              </View>
            )}
            {message.text ? (
              <View className="flex-row flex-wrap items-end gap-x-2 px-3.5 py-2.5">
                <AppText
                  variant="body"
                  className={mine ? "text-on-paint" : undefined}
                >
                  {message.text}
                </AppText>
                <View className="flex-row items-center gap-1">
                  <AppText
                    variant="micro"
                    className={mine ? "text-on-paint/75" : "text-ink-faint"}
                  >
                    {shortTime(message.createdAt)}
                  </AppText>
                  {mine && (
                    <View
                      accessible
                      accessibilityLabel={message.pending ? "Sending" : read ? "Read" : "Sent"}
                    >
                      <Icon
                        name={message.pending ? "clock" : read ? "read" : "check"}
                        size={16}
                        color={palette.onPaint}
                        paint={null}
                      />
                    </View>
                  )}
                </View>
              </View>
            ) : null}
          </View>
        </AnimatedPressable>

        {reactions.length > 0 && (
          <View
            className={cn(
              "-mt-1.5 flex-row gap-1",
              mine ? "self-end mr-2" : "self-start ml-2",
            )}
          >
            {reactions.map(([emoji, users]) => (
              <View
                key={emoji}
                className="flex-row items-center gap-1 rounded-xs border border-line-strong bg-elevated px-1.5 py-0.5"
              >
                <AppText className="text-[13px] leading-[18px]">{emoji}</AppText>
                {users.length > 1 && (
                  <AppText variant="micro">{users.length}</AppText>
                )}
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}
