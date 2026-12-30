import React, { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Heart, Send, Trash2 } from "lucide-react-native";
import {
  useAddMediaComment,
  useEventMedia,
  useMediaComments,
  useToggleMediaLike,
} from "@/hooks/useSocial";
import { useAction } from "@/hooks/useAction";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { goBack } from "@/utils/goBack";
import { useTheme } from "@/theme/ThemeProvider";
import { fromNow } from "@/utils/datetime";
import { compactNumber } from "@/utils/format";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Button,
  Header,
  Input,
  KeyboardSpace,
  LoadError,
  NotAvailable,
  RowSkeleton,
  Sheet,
  Skeleton,
  useToast,
} from "@/components/ui";

/** Media viewer with likes and comments. Needs `eventId` to find the item. */
export default function MediaViewer() {
  const { id, eventId } = useLocalSearchParams<{ id: string; eventId?: string }>();
  const { width } = useWindowDimensions();
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardHeight() > 0;
  const toast = useToast();
  const userId = useMyUserId();

  const wall = useEventMedia(eventId, !!eventId);
  const onWall = wall.media.find((m) => m.id === id);
  // Older than the loaded pages, or opened from a link without the event.
  const single = useQuery({
    queryKey: ["media", "one", id],
    queryFn: () => getApi().getMedia(id),
    enabled: !onWall && !wall.loading,
  });
  const found = onWall ?? single.data;

  const comments = useMediaComments(id);
  const addComment = useAddMediaComment(id);
  const toggleLike = useToggleMediaLike();
  const [text, setText] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const like = useAction(
    async (mediaId: string) => {
      await toggleLike.mutateAsync(mediaId);
      if (!onWall) await single.refetch();
    },
    { title: "Couldn't save that" },
  );
  const comment = useAction(
    async () => {
      if (!text.trim()) return;
      await addComment.mutateAsync(text.trim());
      setText("");
    },
    { title: "Couldn't post your comment" },
  );
  const remove = useAction(
    async (mediaId: string) => {
      await getApi().deleteMedia(mediaId);
      setConfirmDelete(false);
      toast.show("info", "Photo removed");
      goBack();
    },
    { title: "Couldn't remove it" },
  );

  if (!found) {
    if (wall.loading || single.isPending) {
      return (
        <View className="flex-1 bg-app">
          <Header />
          <Skeleton className="w-full" height={width} />
        </View>
      );
    }
    return (
      <NotAvailable
        title="This memory is gone"
        message="Whoever shared it took it down, or you're no longer on the list."
        error={single.error}
        onRetry={single.refetch}
      />
    );
  }

  const liked = userId ? found.likedBy.includes(userId) : false;
  const isOwner = userId === found.ownerId;

  return (
    <KeyboardSpace>
      <Header
        title={`@${found.owner.handle}`}
        subtitle={fromNow(found.createdAt)}
        right={
          isOwner ? (
            <AnimatedPressable
              onPress={() => setConfirmDelete(true)}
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
            onPress={() => like.run(found.id)}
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
            {found.commentCount === 1 ? "1 comment" : `${Math.max(found.commentCount, comments.data?.length ?? 0)} comments`}
          </AppText>
          {comments.isError ? (
            <LoadError error={comments.error} onRetry={comments.refetch} className="py-4" />
          ) : comments.isPending ? (
            <RowSkeleton />
          ) : null}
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
      <View
        className="border-t border-line bg-app px-5 pt-2.5"
        style={{ paddingBottom: keyboardOpen ? 10 : Math.max(insets.bottom, 10) }}
      >
        <Input
          placeholder="Add a comment…"
          value={text}
          onChangeText={setText}
          maxLength={500}
          rightSlot={
            <AnimatedPressable
              accessibilityRole="button"
              accessibilityLabel="Post comment"
              disabled={!text.trim() || comment.busy}
              onPress={() => comment.run()}
            >
              <Send
                size={18}
                color={text.trim() && !comment.busy ? palette.brand : palette.inkFaint}
              />
            </AnimatedPressable>
          }
        />
      </View>
      <Sheet visible={confirmDelete} onClose={() => setConfirmDelete(false)}>
        <AppText variant="heading" className="mb-2">
          Remove this?
        </AppText>
        <AppText variant="caption" className="mb-6">
          It disappears for everyone, with its comments. This can&apos;t be undone.
        </AppText>
        <Button
          title="Remove"
          variant="danger"
          size="lg"
          fullWidth
          loading={remove.busy}
          onPress={() => remove.run(found.id)}
        />
      </Sheet>
    </KeyboardSpace>
  );
}
