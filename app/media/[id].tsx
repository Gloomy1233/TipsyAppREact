import React, { useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { FlashList } from "@shopify/flash-list";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useFrame } from "@/hooks/useFrame";
import { Icon } from "@/components/icons/Icon";
import { ClipButtons, ClipView } from "@/components/media/Clip";
import { ReportSheet } from "@/components/social/ReportSheet";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  BottomBar,
  Dialog,
  Header,
  IconButton,
  Input,
  KeyboardSpace,
  LoadError,
  Menu,
  NotAvailable,
  PhotoViewer,
  RowSkeleton,
  Skeleton,
  useToast,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useClip } from "@/hooks/useClip";
import { useMyMembership } from "@/hooks/useEvents";
import {
  useAddMediaComment,
  useEventMedia,
  useMediaComments,
  useToggleMediaLike,
} from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { MediaComment } from "@/types/models";
import { fromNow } from "@/utils/datetime";
import { compactNumber } from "@/utils/format";
import { goBack } from "@/utils/goBack";
import { ratioOf, rememberRatio } from "@/utils/photoRatio";
import { copy } from "@/copy";

/** The rules hold this too: firebase/firestore.rules. */
const COMMENT_MAX = 500;

function CommentRow({ comment }: { comment: MediaComment }) {
  const router = useRouter();
  const { user, text, createdAt } = comment;
  return (
    <View className="flex-row gap-3 px-5 py-2">
      <AnimatedPressable
        accessibilityLabel={user.displayName}
        accessibilityHint={copy.common.opensTheirProfile}
        hitSlop={6}
        onPress={() => router.push(`/user/${comment.userId}`)}
        className="self-start"
      >
        <Avatar uri={user.avatarUrl} name={user.displayName} size="sm" />
      </AnimatedPressable>
      <View accessible className="flex-1 pt-0.5">
        <AppText variant="captionMedium">
          {user.displayName}, {fromNow(createdAt)}
        </AppText>
        <AppText>{text}</AppText>
      </View>
    </View>
  );
}

/** One photo or video from a party, whole, with what people say about it. */
export default function MediaViewer() {
  const { id, eventId } = useLocalSearchParams<{ id: string; eventId?: string }>();
  const { width, height } = useFrame();
  const router = useRouter();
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
  const isHost = membership?.role === "host" || membership?.role === "cohost";
  const clip = useClip(found?.kind === "video" ? found.url : null);

  const comments = useMediaComments(id);
  const addComment = useAddMediaComment(id);
  const toggleLike = useToggleMediaLike();
  const [text, setText] = useState("");
  /** What the photo really is. What it was saved with can be off. */
  const [ratio, setRatio] = useState<number>();
  const [over, setOver] = useState<"menu" | "remove" | "report" | "photo" | null>(null);
  const close = () => setOver(null);

  const like = useAction(
    async (mediaId: string) => {
      await toggleLike.mutateAsync(mediaId);
      if (!onWall) await single.refetch();
    },
    { title: copy.photo.couldntSaveThat },
  );
  const comment = useAction(
    async () => {
      if (!text.trim()) return;
      await addComment.mutateAsync(text.trim());
      setText("");
    },
    { title: copy.photo.couldntPostYourComment },
  );
  const remove = useAction(
    async (mediaId: string) => {
      await getApi().deleteMedia(mediaId);
      close();
      toast.show("info", copy.photo.itsOffTheWall);
      goBack();
    },
    { title: copy.photo.couldntRemoveIt },
  );

  if (!found) {
    if (wall.loading || single.isPending) {
      return (
        <View className="flex-1 bg-app">
          <Header />
          <Skeleton className="w-full rounded-none" style={{ height: width }} />
        </View>
      );
    }
    return (
      <NotAvailable
        title={copy.photo.thisOneIsGone}
        message={copy.photo.whoeverSharedItTook}
        error={single.error}
        onRetry={single.refetch}
      />
    );
  }

  const isVideo = found.kind === "video";
  const what = isVideo ? "video" : "photo";
  const liked = !!userId && found.likedBy.includes(userId);
  const isMine = userId === found.ownerId;
  const said = comments.data ?? [];
  const label = found.caption ?? copy.photo.by(isVideo, found.owner.displayName);
  // Whole, and still leaving room for the first words under it.
  const still = isVideo ? (found.thumbUrl ?? undefined) : found.url;
  const photoHeight = Math.min(width / (ratio ?? ratioOf(still) ?? found.aspectRatio), height * 0.6);

  return (
    <KeyboardSpace>
      <Header
        title={found.owner.displayName}
        subtitle={fromNow(found.createdAt)}
        face={<Avatar uri={found.owner.avatarUrl} name={found.owner.displayName} size="sm" />}
        titleHint={copy.common.opensTheirProfile}
        onTitlePress={() => router.push(`/user/${found.ownerId}`)}
        right={<IconButton icon="more" label={copy.photo.more} onPress={() => setOver("menu")} />}
      />
      <FlashList
        data={said}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <CommentRow comment={item} />}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListHeaderComponent={
          <View className="pb-2">
            <AnimatedPressable
              accessibilityRole={isVideo ? "image" : "button"}
              accessibilityLabel={label}
              accessibilityHint={isVideo ? undefined : copy.photo.showsItOnThe}
              disabled={isVideo}
              isStatus
              pressScale={1}
              onPress={() => setOver("photo")}
              className="bg-sunken"
              style={{ width, height: photoHeight }}
            >
              <Image
                source={{ uri: still }}
                onLoad={({ source }) => still && setRatio(rememberRatio(still, source.width, source.height))}
                style={{ flex: 1 }}
                contentFit="contain"
                transition={150}
              />
              {isVideo ? (
                <ClipView clip={clip} fit="contain" style={{ position: "absolute", inset: 0 }} />
              ) : null}
            </AnimatedPressable>
            {isVideo ? (
              <ClipButtons
                clip={clip}
                style={{ position: "absolute", right: 16, top: photoHeight - 60 }}
              />
            ) : null}
            {clip.failed ? (
              <AppText variant="caption" className="px-5 pt-3">
                {copy.photo.thisVideoDoesntPlay}
              </AppText>
            ) : null}
            <View className="flex-row items-center gap-3 px-5 pt-2">
              <AnimatedPressable
                haptic="light"
                pressScale={0.9}
                accessibilityLabel={copy.photo.likeSoFar(found.likeCount)}
                accessibilityState={{ selected: liked, disabled: !wasThere }}
                disabled={!wasThere}
                isStatus={!wasThere}
                onPress={() => like.run(found.id)}
                className="min-h-[48px] min-w-[48px] flex-row items-center gap-2"
              >
                <Icon name="heart" size={28} paint="coral" active={liked} />
                <AppText variant="bodyMedium">{compactNumber(found.likeCount)}</AppText>
              </AnimatedPressable>
              <AppText variant="caption">
                {copy.photo.countComments(Math.max(found.commentCount, said.length))}
              </AppText>
            </View>
            {found.caption ? <AppText className="px-5 pt-1">{found.caption}</AppText> : null}
          </View>
        }
        ListEmptyComponent={
          comments.isError ? (
            <LoadError error={comments.error} onRetry={comments.refetch} className="py-4" />
          ) : comments.isPending ? (
            <View className="px-5">
              <RowSkeleton />
            </View>
          ) : wasThere ? (
            <AppText variant="caption" className="px-5 pt-2">
              {copy.photo.nobodyHasSaidAnything}
            </AppText>
          ) : null
        }
      />

      <BottomBar>
        {wasThere ? (
          <Input
            accessibilityLabel={copy.photo.yourComment}
            placeholder={copy.photo.saySomethingNice}
            value={text}
            onChangeText={setText}
            maxLength={COMMENT_MAX}
            returnKeyType="send"
            submitBehavior="submit"
            onSubmitEditing={() => comment.run()}
            containerClassName="flex-1"
            rightSlot={
              <IconButton
                icon="send"
                label={copy.photo.postComment}
                look="plain"
                className="-mr-3"
                disabled={!text.trim()}
                loading={comment.busy}
                onPress={() => comment.run()}
              />
            }
          />
        ) : (
          <AppText variant="caption" className="flex-1 py-2 text-center">
            {memberLoading ? " " : copy.photo.likesAndCommentsAre}
          </AppText>
        )}
      </BottomBar>

      <PhotoViewer url={over === "photo" ? found.url : null} label={label} onClose={close} />
      <Menu
        visible={over === "menu"}
        onClose={() => setOver((now) => (now === "menu" ? null : now))}
        label={copy.photo.this(what)}
        items={[
          { icon: "party", title: copy.photo.goToTheParty, onPress: () => router.push(`/event/${found.eventId}`) },
          (isMine || isHost) && {
            icon: "remove",
            title: isMine ? copy.photo.removeThis(what) : copy.photo.takeItOffYour,
            danger: true,
            onPress: () => setOver("remove"),
          },
          !isMine && {
            icon: "flag",
            title: copy.photo.reportThis(what),
            danger: true,
            onPress: () => setOver("report"),
          },
        ]}
      />
      <ReportSheet target="media" id={found.id} visible={over === "report"} onClose={close} />
      <Dialog
        visible={over === "remove"}
        onClose={close}
        icon="photo"
        title={copy.photo.askRemove(what)}
        message={copy.photo.itDisappearsForEveryone}
        confirmTitle={copy.common.remove}
        onConfirm={() => remove.run(found.id)}
        danger
        loading={remove.busy}
        error={remove.error}
        closeTitle={copy.photo.keepIt}
      />
    </KeyboardSpace>
  );
}
