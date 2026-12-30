import React, { useEffect, useState } from "react";
import { Keyboard, Platform, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ImagePlus, Send, X } from "lucide-react-native";
import type { Message } from "@/types/models";
import { pickFromLibrary } from "@/hooks/useMediaPicker";
import { useTheme } from "@/theme/ThemeProvider";
import { AnimatedPressable, AppText } from "@/components/ui";

export interface ChatComposerProps {
  onSend: (input: {
    text: string;
    mediaUrl?: string | null;
    mediaAspectRatio?: number | null;
    type?: Message["type"];
    replyTo?: Message["replyTo"];
  }) => void;
  onTyping?: () => void;
  replyTo: Message | null;
  onClearReply: () => void;
  disabled?: boolean;
}

export function ChatComposer({
  onSend,
  onTyping,
  replyTo,
  onClearReply,
  disabled,
}: ChatComposerProps) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const canSend = text.trim().length > 0;

  useEffect(() => {
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvt, () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(hideEvt, () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const send = () => {
    if (!canSend) return;
    onSend({
      text: text.trim(),
      replyTo: replyTo
        ? {
            messageId: replyTo.id,
            text: replyTo.text || "Media",
            senderName: replyTo.sender.displayName,
          }
        : undefined,
    });
    setText("");
    onClearReply();
  };

  const attachImage = async () => {
    const picked = await pickFromLibrary({ allowVideo: false });
    if (!picked) return;
    onSend({
      text: "",
      type: "image",
      mediaUrl: picked.uri,
      mediaAspectRatio: picked.aspectRatio,
    });
  };

  return (
    <View
      className="border-t border-line bg-app px-4 pt-2"
      style={{
        // Sit above the system nav when closed; sit flush on the keyboard when open
        paddingBottom: keyboardOpen ? 8 : Math.max(insets.bottom, 10),
      }}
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
          <AnimatedPressable onPress={onClearReply} hitSlop={8}>
            <X size={16} color={palette.inkFaint} />
          </AnimatedPressable>
        </View>
      )}
      <View className="flex-row items-end gap-2">
        <AnimatedPressable
          onPress={attachImage}
          haptic="light"
          className="h-11 w-11 items-center justify-center rounded-full bg-sunken"
          disabled={disabled}
        >
          <ImagePlus size={20} color={palette.inkDim} />
        </AnimatedPressable>
        <View className="max-h-32 flex-1 justify-center rounded-[22px] border border-line bg-sunken px-4 py-2">
          <TextInput
            className="font-sans text-[15px] text-ink p-0"
            placeholder="Message…"
            placeholderTextColor={palette.inkFaint}
            value={text}
            multiline
            onChangeText={(t) => {
              setText(t);
              onTyping?.();
            }}
            editable={!disabled}
          />
        </View>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          onPress={send}
          disabled={!canSend || disabled}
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
    </View>
  );
}
