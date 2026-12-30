import React from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { AnimatedPressable, AppText, Menu, useToast } from "@/components/ui";
import { REACTION_EMOJIS } from "@/constants/events";
import { useMyUserId } from "@/store/authStore";
import type { Chat, Message } from "@/types/models";
import { cn } from "@/utils/cn";
import { copy } from "@/copy";

/** What to do with one message, and who reacted to it. */
export function MessageMenu({
  message,
  chat,
  visible,
  onClose,
  onReact,
  onReply,
  onReport,
}: {
  /** Stays while the sheet leaves, so it doesn't empty on its way out. */
  message: Message | null;
  chat: Chat | null;
  visible: boolean;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onReport: () => void;
}) {
  const userId = useMyUserId();
  const toast = useToast();
  if (!message) return null;
  const mine = message.senderId === userId;
  const nameOf = (id: string) =>
    id === userId ? copy.common.you : (chat?.participants[id]?.displayName ?? copy.messageMenu.someoneWhoLeft).split(" ")[0];
  const reactions = Object.entries(message.reactions).filter(([, users]) => users.length > 0);

  return (
    <Menu
      visible={visible}
      onClose={onClose}
      label={copy.messageMenu.messageFrom(mine, message.sender.displayName)}
      items={[
        { icon: "reply", title: copy.messageMenu.reply, onPress: onReply },
        !!message.text && {
          icon: "copy",
          title: copy.messageMenu.copyText,
          onPress: async () => {
            await Clipboard.setStringAsync(message.text);
            toast.show("info", copy.messageMenu.copied);
          },
        },
        !mine && { icon: "flag", title: copy.messageMenu.reportMessage, subtitle: copy.common.onlyTipsySeesIt, onPress: onReport },
      ]}
    >
      <View className="mb-2 flex-row flex-wrap justify-between gap-y-2">
        {REACTION_EMOJIS.map((emoji) => {
          const chosen = !!userId && !!message.reactions[emoji]?.includes(userId);
          return (
            <AnimatedPressable
              key={emoji}
              accessibilityLabel={chosen ? copy.messageMenu.takeBack(emoji) : copy.messageMenu.reactWith(emoji)}
              accessibilityState={{ selected: chosen }}
              haptic="light"
              pressScale={0.8}
              onPress={() => {
                onReact(emoji);
                onClose();
              }}
              className={cn(
                "h-[52px] w-[23%] items-center justify-center rounded-md",
                chosen ? "bg-brand" : "bg-sunken",
              )}
            >
              <AppText className="text-[24px] leading-[32px]">{emoji}</AppText>
            </AnimatedPressable>
          );
        })}
      </View>
      {reactions.length > 0 ? (
        <View className="gap-1 px-1 py-2">
          {reactions.map(([emoji, users]) => (
            <AppText key={emoji} variant="caption" numberOfLines={2}>
              {emoji} {users.map(nameOf).join(", ")}
            </AppText>
          ))}
        </View>
      ) : null}
    </Menu>
  );
}
