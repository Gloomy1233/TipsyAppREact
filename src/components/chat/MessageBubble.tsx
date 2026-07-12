import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { CheckCheck, Megaphone } from "lucide-react-native";
import type { Message } from "@/types/models";
import { shortTime } from "@/utils/datetime";
import { useTheme } from "@/theme/ThemeProvider";
import { AnimatedPressable, AppText, Avatar } from "@/components/ui";
import { cn } from "@/utils/cn";

export interface MessageBubbleProps {
  message: Message;
  mine: boolean;
  /** Show sender avatar+name (group chats, first message of a run). */
  showSender: boolean;
  onLongPress?: () => void;
  onPressImage?: (url: string) => void;
}

export function MessageBubble({
  message,
  mine,
  showSender,
  onLongPress,
  onPressImage,
}: MessageBubbleProps) {
  const { palette } = useTheme();
  const reactions = Object.entries(message.reactions).filter(
    ([, users]) => users.length > 0,
  );

  if (message.type === "system") {
    return (
      <View className="my-2 items-center">
        <View className="rounded-full bg-sunken px-4 py-1.5">
          <AppText variant="micro">{message.text}</AppText>
        </View>
      </View>
    );
  }

  if (message.type === "announcement") {
    return (
      <View className="my-2 rounded-lg border border-brand/30 bg-brand-soft p-3.5">
        <View className="mb-1 flex-row items-center gap-2">
          <Megaphone size={14} color={palette.brand} />
          <AppText variant="micro" className="text-brand font-sans-semibold uppercase tracking-wider">
            Host announcement
          </AppText>
        </View>
        <AppText variant="bodyMedium">{message.text}</AppText>
        <AppText variant="micro" className="mt-1 self-end">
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
          onPress={
            message.mediaUrl && message.type === "image"
              ? () => onPressImage?.(message.mediaUrl!)
              : undefined
          }
        >
          <View
            className={cn(
              "overflow-hidden rounded-[20px]",
              mine
                ? "bg-brand rounded-br-md"
                : "bg-surface border border-line rounded-bl-md",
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
                  "mx-3 mt-2.5 rounded-md border-l-2 px-2.5 py-1.5",
                  mine
                    ? "border-white/60 bg-white/15"
                    : "border-brand bg-brand-soft",
                )}
              >
                <AppText
                  variant="micro"
                  className={mine ? "text-white/80" : "text-brand"}
                >
                  {message.replyTo.senderName}
                </AppText>
                <AppText
                  variant="caption"
                  numberOfLines={1}
                  className={mine ? "text-white/70" : undefined}
                >
                  {message.replyTo.text}
                </AppText>
              </View>
            )}
            {message.text ? (
              <View className="flex-row flex-wrap items-end gap-x-2 px-3.5 py-2.5">
                <AppText
                  variant="body"
                  className={mine ? "text-white" : undefined}
                >
                  {message.text}
                </AppText>
                <View className="flex-row items-center gap-1">
                  <AppText
                    variant="micro"
                    className={mine ? "text-white/60" : "text-ink-faint"}
                  >
                    {shortTime(message.createdAt)}
                  </AppText>
                  {mine && (
                    <CheckCheck
                      size={13}
                      color={
                        message.readBy.length > 1
                          ? "#7DD3FC"
                          : "rgba(255,255,255,0.6)"
                      }
                    />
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
                className="flex-row items-center gap-0.5 rounded-full border border-line bg-elevated px-1.5 py-0.5"
              >
                <AppText style={{ fontSize: 11 }}>{emoji}</AppText>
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
