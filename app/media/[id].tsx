import React, { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Heart, Send, Trash2 } from "lucide-react-native";
import {
  useAddMediaComment,
  useEventMedia,
  useMediaComments,
  useToggleMediaLike,
} from "@/hooks/useSocial";
import { useSubscription } from "@/hooks/useSubscription";
import { getApi } from "@/services/api";
import type { MediaItem } from "@/types/models";
import { useMyUserId } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import { fromNow } from "@/utils/datetime";
import { compactNumber } from "@/utils/format";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Header,
  Input,
  useToast,
} from "@/components/ui";

/**
 * Media viewer with likes + comments. The item is looked up from whichever
 * event album is already cached; falls back to a one-off subscription scan.
 */
export default function MediaViewer() {
  const { id, eventId } = useLocalSearchParams<{ id: string; eventId?: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { palette } = useTheme();
  const toast = useToast();
  const userId = useMyUserId();

  // Media docs live per-event; without an eventId hint we scan known events
  // via the demo/global media listing keyed by id.
  const [item, setItem] = useState<MediaItem | null>(null);
  const { media } = useEventMedia(eventId ?? item?.eventId);

  // find in currently-known media
  const found = useMemo(
    () => media.find((m) => m.id === id) ?? item,
    [media, id, item],
  );

  // Fallback: search across events by probing the demo db through
  // subscribeEventMedia of the event referenced in the URL param — when
  // deep-linked without an eventId we show comments-only mode.
  useSubscription<MediaItem[]>(
    !found && eventId ? (cb) => getApi().subscribeEventMedia(eventId, cb) : null,
    [eventId, found],
  );

  const comments = useMediaComments(id);
  const addComment = useAddMediaComment(id);
  const toggleLike = useToggleMediaLike();
  const [text, setText] = useState("");

  if (!found) {
    return (
      <View className="flex-1 bg-app">
        <Header title="Media" />
        <View className="flex-1 items-center justify-center">
          <AppText variant="caption">This memory is gone or still loading…</AppText>
        </View>
      </View>
    );
  }

  const liked = userId ? found.likedBy.includes(userId) : false;
  const isOwner = userId === found.ownerId;

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-app"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header
        title={`@${found.owner.handle}`}
        subtitle={fromNow(found.createdAt)}
        right={
          isOwner ? (
            <AnimatedPressable
              onPress={async () => {
                await getApi().deleteMedia(found.id);
                toast.show("info", "Deleted");
                router.back();
              }}
              className="h-10 w-10 items-center justify-center rounded-full border border-danger/30 bg-danger-soft"
            >
              <Trash2 size={17} color={palette.danger} />
            </AnimatedPressable>
          ) : undefined
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        <Image
          source={{ uri: found.url }}
          style={{
            width,
            height: width / Math.max(0.5, Math.min(1.8, found.aspectRatio)),
          }}
          contentFit="cover"
          transition={150}
        />

        {/* Actions */}
        <View className="flex-row items-center gap-4 px-5 py-3.5">
          <AnimatedPressable
            haptic="light"
            pressScale={0.8}
            onPress={() => toggleLike.mutate(found.id)}
            className="flex-row items-center gap-2"
          >
            <Heart
              size={24}
              color={liked ? palette.live : palette.ink}
              fill={liked ? palette.live : "transparent"}
            />
            <AppText variant="bodyMedium">
              {compactNumber(found.likeCount)}
            </AppText>
          </AnimatedPressable>
          <AppText variant="caption" className="flex-1" numberOfLines={1}>
            {found.caption ?? ""}
          </AppText>
        </View>

        {/* Comments */}
        <View className="gap-4 px-5 pt-2">
          <AppText variant="label">
            {comments.data?.length ?? 0} comments
          </AppText>
          {(comments.data ?? []).map((c) => (
            <View key={c.id} className="flex-row gap-3">
              <Avatar uri={c.user.avatarUrl} name={c.user.displayName} size="sm" />
              <View className="flex-1 rounded-lg rounded-tl-sm bg-surface border border-line px-3.5 py-2.5">
                <AppText variant="captionMedium" className="text-ink">
                  {c.user.displayName}
                  <AppText variant="micro">  {fromNow(c.createdAt)}</AppText>
                </AppText>
                <AppText variant="body" className="mt-0.5">
                  {c.text}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Composer */}
      <View className="border-t border-line bg-app px-5 py-2.5">
        <Input
          placeholder="Add a comment…"
          value={text}
          onChangeText={setText}
          rightSlot={
            <AnimatedPressable
              disabled={!text.trim()}
              onPress={() => {
                addComment.mutate(text.trim(), {
                  onSuccess: () => setText(""),
                });
              }}
            >
              <Send
                size={18}
                color={text.trim() ? palette.brand : palette.inkFaint}
              />
            </AnimatedPressable>
          }
        />
      </View>
    </KeyboardAvoidingView>
  );
}
