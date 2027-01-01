import React, { useState } from "react";
import { Platform, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SendMessageInput } from "@/services/api";
import type { Message } from "@/types/models";
import { useAction, useFail } from "@/hooks/useAction";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { pickFromLibrary } from "@/hooks/useMediaPicker";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText, IconButton } from "@/components/ui";
import { messageText } from "./MessageBubble";
import { copy } from "@/copy";

/** The rules hold this too: firebase/firestore.rules. */
const MESSAGE_MAX = 2000;

export interface ChatComposerProps {
  /** Fails when the message was refused. */
  onSend: (input: Omit<SendMessageInput, "chatId">) => Promise<unknown>;
  onTyping: () => void;
  onStopTyping: () => void;
  replyTo: Message | null;
  onReply: (message: Message | null) => void;
}

/**
 * The box is never locked. Without a signal a message waits in the chat, marked
 * as sending, and you can go on writing.
 */
export function ChatComposer({
  onSend,
  onTyping,
  onStopTyping,
  replyTo,
  onReply,
}: ChatComposerProps) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardHeight() > 0;
  const [text, setText] = useState("");
  const canSend = text.trim().length > 0;
  const left = MESSAGE_MAX - text.length;

  const fail = useFail(copy.chatComposer.couldntSend);
  const attach = useAction(
    async () => {
      const picked = await pickFromLibrary();
      if (!picked) return;
      await onSend({
        type: "image",
        mediaUrl: picked.uri,
        mediaAspectRatio: picked.aspectRatio,
      });
    },
    { title: copy.chatComposer.couldntSendThatPhoto },
  );

  const send = async () => {
    if (!canSend) return;
    const sent = text;
    const reply = replyTo;
    setText("");
    onReply(null);
    onStopTyping();
    try {
      await onSend({
        text: sent.trim(),
        replyTo: reply && {
          messageId: reply.id,
          text: messageText(reply),
          senderName: reply.sender.displayName,
        },
      });
    } catch (e) {
      // Give it back, unless they are already writing the next one.
      setText((now) => now || sent);
      onReply(reply);
      fail(e);
    }
  };

  return (
    <View
      className="border-t border-line bg-app px-4 pt-2"
      style={{ paddingBottom: keyboardOpen ? 8 : Math.max(insets.bottom, 10) }}
    >
      {replyTo && (
        <View className="mb-2 flex-row items-center gap-2 rounded-sm bg-brand-soft py-1 pl-3">
          <View className="flex-1">
            <AppText variant="micro" className="text-brand">
              {copy.chatComposer.replyingTo(replyTo.sender.displayName)}
            </AppText>
            <AppText variant="caption" numberOfLines={1}>
              {messageText(replyTo)}
            </AppText>
          </View>
          <IconButton
            icon="close"
            label={copy.chatComposer.dontReplyToThis}
            look="plain"
            size={44}
            onPress={() => onReply(null)}
          />
        </View>
      )}
      <View className="flex-row items-end gap-2">
        <IconButton
          icon="addPhoto"
          label={copy.chatComposer.sendAPhoto}
          look="plain"
          loading={attach.busy}
          onPress={() => attach.run()}
        />
        <View className="max-h-32 min-h-[48px] flex-1 justify-center rounded-md border border-line-strong bg-surface">
          <TextInput
            className="px-4 py-2 font-sans text-[16px] text-ink"
            accessibilityLabel={copy.chatComposer.yourMessage}
            placeholder={copy.chatComposer.message}
            cursorColor={palette.brand}
            selectionColor={palette.paint.lilac}
            placeholderTextColor={palette.inkFaint}
            value={text}
            multiline
            {...(Platform.OS === "web" && { rows: 1 })}
            maxLength={MESSAGE_MAX}
            // On a real keyboard Enter sends, and Shift with it starts a line.
            onKeyPress={(e) => {
              const key = e.nativeEvent as { key: string; shiftKey?: boolean; isComposing?: boolean };
              if (Platform.OS !== "web" || key.key !== "Enter" || key.shiftKey || key.isComposing) return;
              e.preventDefault();
              send();
            }}
            onChangeText={(t) => {
              setText(t);
              onTyping();
            }}
          />
          {left < 100 && (
            <AppText variant="micro" className="self-end px-4 pb-1">
              {copy.chatComposer.left(left)}
            </AppText>
          )}
        </View>
        <IconButton
          icon="send"
          label={copy.chatComposer.send}
          look={canSend ? "paint" : "plain"}
          disabled={!canSend}
          onPress={send}
        />
      </View>
      {attach.busy && (
        <AppText variant="micro" className="mt-1.5">
          {copy.chatComposer.sendingYourPhoto}
        </AppText>
      )}
    </View>
  );
}
