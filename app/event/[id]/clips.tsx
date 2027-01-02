import React, { useMemo } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClipPager, type Reel } from "@/components/clips/ClipPager";
import { Icon } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Avatar, EmptyState, IconButton, NotAvailable, Skeleton } from "@/components/ui";
import { ClockBar } from "@/components/ui/ClockBar";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useEvent, useMyMembership } from "@/hooks/useEvents";
import { useEventMedia, useToggleMediaLike } from "@/hooks/useSocial";
import { useMyUserId } from "@/store/authStore";
import { ForceTheme, useTheme } from "@/theme/ThemeProvider";
import type { MediaItem } from "@/types/models";
import { fromNow } from "@/utils/datetime";
import { isEventHost } from "@/utils/eventState";
import { compactNumber } from "@/utils/format";
import { goBack } from "@/utils/goBack";

type Moment = Reel & { item: MediaItem };

/** Who took it and when, and the two things people do with it. */
function Words({ item }: { item: MediaItem }) {
  const router = useRouter();
  const userId = useMyUserId();
  const { palette } = useTheme();
  const toggle = useToggleMediaLike();
  const like = useAction(() => toggle.mutateAsync(item.id), { title: copy.photo.couldntSaveThat });
  const mine = !!userId && item.likedBy.includes(userId);
  const open = () => router.push(`/media/${item.id}?eventId=${item.eventId}`);
  return (
    <View className="flex-row items-end gap-4 px-5 pb-4">
      <AnimatedPressable
        accessibilityLabel={item.owner.displayName}
        accessibilityHint={copy.common.opensTheirProfile}
        className="flex-1 flex-row items-center gap-3"
        onPress={() => router.push(`/user/${item.ownerId}`)}
      >
        <Avatar uri={item.owner.avatarUrl} name={item.owner.displayName} />
        <View className="flex-1">
          <AppText variant="bodySemibold" className="text-white" numberOfLines={1}>
            {item.owner.displayName}
          </AppText>
          <AppText variant="caption" className="text-white">
            {fromNow(item.createdAt)}
          </AppText>
        </View>
      </AnimatedPressable>
      {[
        { icon: "heart" as const, label: mine ? copy.clips.unlike : copy.clips.like, count: item.likeCount, on: mine, go: () => like.run() },
        { icon: "chats" as const, label: copy.clips.comments, count: item.commentCount, on: false, go: open },
      ].map(({ icon, label, count, on, go }) => (
        <AnimatedPressable key={icon} accessibilityLabel={`${label}, ${count}`} accessibilityState={{ selected: on }} haptic="light" pressScale={0.85} onPress={go} className="min-h-12 min-w-12 items-center justify-center gap-0.5">
          <Icon name={icon} size={30} active={on} play={on} color={on ? undefined : palette.onPhoto} paint={on ? undefined : null} />
          <AppText variant="captionMedium" className="text-white">
            {compactNumber(count)}
          </AppText>
        </AnimatedPressable>
      ))}
    </View>
  );
}

/** A party's wall, one moment at a time and as large as the screen. */
function Clips() {
  const { id, start } = useLocalSearchParams<{ id: string; start?: string }>();
  const insets = useSafeAreaInsets();
  const userId = useMyUserId();
  const { membership, loading: memberLoading, error: memberError, retry: retryMember } = useMyMembership(id);
  const { event, loading, error, retry } = useEvent(id, !!membership);
  const inside = !!membership || isEventHost(event, userId);
  const wall = useEventMedia(id, inside);
  const category = event?.category ?? "house";
  const moments = useMemo<Moment[]>(
    () => wall.media.map((item) => ({ id: item.id, photo: item.thumbUrl ?? item.url, video: item.kind === "video" ? item.url : null, category, item })),
    [wall.media, category],
  );
  if (!loading && !memberLoading && !inside) {
    return (
      <NotAvailable
        title={copy.album.guestsOnly}
        message={copy.album.theAlbumIsFor}
        error={error ?? memberError}
        onRetry={() => {
          retry();
          retryMember();
        }}
      />
    );
  }
  return (
    <View className="flex-1 bg-app">
      {moments.length > 0 ? (
        <ClipPager reels={moments} startId={start} bottom={insets.bottom + 8} onEnd={wall.loadMore}>
          {({ item }) => <Words item={item} />}
        </ClipPager>
      ) : wall.loading || memberLoading ? (
        <Skeleton className="flex-1 rounded-none" />
      ) : (
        <View className="flex-1 justify-center">
          <EmptyState icon="camera" title={copy.live.nothingOnTheWall} message={copy.live.catchTheFirstMoment} />
        </View>
      )}
      <View pointerEvents="box-none" className="absolute inset-x-4 flex-row items-center gap-3" style={{ top: insets.top + 8 }}>
        <IconButton icon="back" label={copy.common.back} look="glass" onPress={goBack} />
        <AppText variant="subheading" className="flex-1 text-white" numberOfLines={1}>
          {event?.title}
        </AppText>
      </View>
    </View>
  );
}

export default function EventClips() {
  return (
    <ForceTheme name="dark">
      <ClockBar style="light" />
      <Clips />
    </ForceTheme>
  );
}
