import React, { useState } from "react";
import { TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SendMessageInput } from "@/services/api";
import type { Message } from "@/types/models";
import { useAction, useFail } from "@/hooks/useAction";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { pickFromLibrary } from "@/hooks/useMediaPicker";
import { useTheme } from "@/theme/ThemeProvider";
import { AppText, IconButton } from "@/components/ui";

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

  const fail = useFail("Couldn't send");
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
    { title: "Couldn't send that photo" },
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
          text: reply.text || "Media",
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
              Replying to {replyTo.sender.displayName}
            </AppText>
            <AppText variant="caption" numberOfLines={1}>
              {replyTo.text || "Media"}
            </AppText>
          </View>
          <IconButton
            icon="close"
            label="Don't reply to this"
            look="plain"
            size={44}
            onPress={() => onReply(null)}
          />
        </View>
      )}
      <View className="flex-row items-end gap-2">
        <IconButton
          icon="addPhoto"
          label="Send a photo"
          look="plain"
          loading={attach.busy}
          onPress={() => attach.run()}
        />
        <View className="max-h-32 min-h-[48px] flex-1 justify-center rounded-md border border-line-strong bg-surface">
          <TextInput
            className="px-4 py-2 font-sans text-[16px] text-ink"
            placeholder="Message…"
            placeholderTextColor={palette.inkFaint}
            value={text}
            multiline
            maxLength={MESSAGE_MAX}
            onChangeText={(t) => {
              setText(t);
              onTyping();
            }}
          />
          {left < 100 && (
            <AppText variant="micro" className="self-end px-4 pb-1">
              {left} left
            </AppText>
          )}
        </View>
        <IconButton
          icon="send"
          label="Send"
          look={canSend ? "paint" : "plain"}
          disabled={!canSend}
          onPress={send}
        />
      </View>
      {attach.busy && (
        <AppText variant="micro" className="mt-1.5">
          Sending your photo…
        </AppText>
      )}
    </View>
  );
}
