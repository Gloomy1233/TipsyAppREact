import React, { useState } from "react";
import { TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ImagePlus, Send, X } from "lucide-react-native";
import type { SendMessageInput } from "@/services/api";
import type { Message } from "@/types/models";
import { useAction, useFail } from "@/hooks/useAction";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { pickFromLibrary } from "@/hooks/useMediaPicker";
import { useTheme } from "@/theme/ThemeProvider";
import { AnimatedPressable, AppText } from "@/components/ui";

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
        <View className="mb-2 flex-row items-center gap-2 rounded-md border-l-2 border-brand bg-brand-soft px-3 py-2">
          <View className="flex-1">
            <AppText variant="micro" className="text-brand">
              Replying to {replyTo.sender.displayName}
            </AppText>
            <AppText variant="caption" numberOfLines={1}>
              {replyTo.text || "Media"}
            </AppText>
          </View>
          <AnimatedPressable onPress={() => onReply(null)} hitSlop={8}>
            <X size={16} color={palette.inkFaint} />
          </AnimatedPressable>
        </View>
      )}
      <View className="flex-row items-end gap-2">
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Send a photo"
          onPress={() => attach.run()}
          haptic="light"
          className="h-11 w-11 items-center justify-center rounded-full bg-sunken"
          disabled={attach.busy}
        >
          <ImagePlus size={20} color={attach.busy ? palette.inkFaint : palette.inkDim} />
        </AnimatedPressable>
        <View className="max-h-32 flex-1 justify-center rounded-[22px] border border-line bg-sunken">
          <TextInput
            className="px-4 py-2 font-sans text-[15px] text-ink"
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
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          onPress={send}
          disabled={!canSend}
          haptic="light"
          pressScale={0.88}
          className={`h-11 w-11 items-center justify-center rounded-full ${
            canSend ? "bg-brand" : "bg-sunken"
          }`}
        >
          <Send
            size={18}
            color={canSend ? "#FFFFFF" : palette.inkFaint}
            style={{ marginLeft: 2 }}
          />
        </AnimatedPressable>
      </View>
      {attach.busy && (
        <AppText variant="micro" className="mt-1.5">
          Sending your photo…
        </AppText>
      )}
    </View>
  );
}
