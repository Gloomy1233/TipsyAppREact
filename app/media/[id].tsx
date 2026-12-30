import React, { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Icon } from "@/components/icons/Icon";
import {
  useAddMediaComment,
  useEventMedia,
  useMediaComments,
  useToggleMediaLike,
} from "@/hooks/useSocial";
import { useAction } from "@/hooks/useAction";
import { useClip } from "@/hooks/useClip";
import { useMyMembership } from "@/hooks/useEvents";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { ClipButtons, ClipView } from "@/components/media/Clip";
import { goBack } from "@/utils/goBack";
import { fromNow } from "@/utils/datetime";
import { compactNumber } from "@/utils/format";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Dialog,
  Header,
  IconButton,
  Input,
  KeyboardSpace,
  LoadError,
  NotAvailable,
  RowSkeleton,
  Skeleton,
  useToast,
} from "@/components/ui";

/** Media viewer with likes and comments. Needs `eventId` to find the item. */
export default function MediaViewer() {
  const { id, eventId } = useLocalSearchParams<{ id: string; eventId?: string }>();
  const { width } = useWindowDimensions();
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

  // Guests of a later party may look, and leave it at that.
  const { membership, loading: memberLoading } = useMyMembership(found?.eventId);
  const wasThere = !!membership;
  const clip = useClip(found?.kind === "video" ? found.url : null);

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
          <Skeleton className="w-full" style={{ height: width }} />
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
            <IconButton icon="remove" label="Remove this" onPress={() => setConfirmDelete(true)} />
          ) : undefined
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        <View style={{ width, height: width / Math.max(0.5, Math.min(1.8, found.aspectRatio)) }}>
          <Image
            source={{ uri: found.kind === "video" ? (found.thumbUrl ?? undefined) : found.url }}
            style={{ flex: 1 }}
            contentFit="cover"
            transition={150}
          />
          {found.kind === "video" ? (
            <>
              <ClipView clip={clip} style={{ position: "absolute", inset: 0 }} />
              <ClipButtons clip={clip} style={{ position: "absolute", right: 16, bottom: 12 }} />
            </>
          ) : null}
        </View>
        {clip.failed ? (
          <AppText variant="caption" className="px-5 pt-3">
            This video doesn&apos;t play right now.
          </AppText>
        ) : null}

        {/* Actions */}
        <View className="flex-row items-center gap-4 px-5 py-3.5">
          <AnimatedPressable
            haptic="light"
            pressScale={0.8}
            accessibilityLabel={`Like, ${found.likeCount} so far`}
            accessibilityState={{ selected: liked, disabled: !wasThere }}
            disabled={!wasThere}
            isStatus={!wasThere}
            onPress={() => like.run(found.id)}
            className="min-h-[48px] min-w-[48px] flex-row items-center gap-2"
          >
            <Icon name="heart" size={28} paint="coral" active={liked} />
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
              <View className="flex-1 rounded-lg rounded-tl-[4px] border border-line bg-surface px-3.5 py-2.5">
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
        {wasThere ? (
        <Input
          placeholder="Add a comment…"
          value={text}
          onChangeText={setText}
          maxLength={500}
          rightSlot={
            <IconButton
              icon="send"
              label="Post comment"
              look="plain"
              className="-mr-3"
              disabled={!text.trim()}
              loading={comment.busy}
              onPress={() => comment.run()}
            />
          }
        />
        ) : memberLoading ? null : (
          <AppText variant="caption" className="py-2 text-center">
            Likes and comments are for people who were there.
          </AppText>
        )}
      </View>
      <Dialog
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        icon="photo"
        title="Remove this?"
        message="It disappears for everyone, with its comments. This can't be undone."
        confirmTitle="Remove"
        onConfirm={() => remove.run(found.id)}
        danger
        loading={remove.busy}
        error={remove.error}
        closeTitle="Keep it"
      />
    </KeyboardSpace>
  );
}
