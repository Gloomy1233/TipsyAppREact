import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Pressable, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Icon } from "@/components/icons/Icon";
import { useStories } from "@/hooks/useSocial";
import { useAction } from "@/hooks/useAction";
import { useClip } from "@/hooks/useClip";
import { ClipButtons, ClipView } from "@/components/media/Clip";
import { getApi } from "@/services/api";
import { reportError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import { fromNow } from "@/utils/datetime";
import { palettes, photoShade } from "@/theme/palette";
import { AnimatedPressable, AppText, Avatar, IconButton, Skeleton, useToast } from "@/components/ui";

const STORY_MS = 5000;

export default function StoryViewer() {
  const { ownerId } = useLocalSearchParams<{ ownerId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const userId = useMyUserId();
  const toast = useToast();
  const { groups, loading } = useStories();
  const focused = useIsFocused();

  const group = useMemo(
    () => groups.find((g) => g.ownerId === ownerId),
    [groups, ownerId],
  );
  const isMine = Boolean(group?.isMine);
  const [index, setIndex] = useState(0);
  const progress = useSharedValue(0);
  /** The story whose photo is on screen. The clock waits for it. */
  const [shownId, setShownId] = useState<string | null>(null);
  const [brokenId, setBrokenId] = useState<string | null>(null);
  /** A finger on the screen, or a question over it. */
  const [held, setHeld] = useState(false);
  const [take, setTake] = useState(0);

  const story = group?.items[index];

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/home");
  }, [router]);

  const next = useCallback(() => {
    if (!group) return;
    if (index < group.items.length - 1) {
      setIndex((i) => i + 1);
    } else {
      close();
    }
  }, [group, index, close]);

  const prev = useCallback(() => {
    if (index > 0) setIndex((i) => i - 1);
    else setTake((n) => n + 1);
  }, [index]);

  const storyId = story?.id;
  useEffect(() => {
    if (!storyId || !userId) return;
    getApi()
      .markStoryViewed(storyId, userId)
      .catch((e) => reportError(e, "marking a story seen"));
  }, [storyId, userId]);

  useEffect(() => {
    progress.value = 0;
  }, [storyId, take, progress]);

  const isVideo = story?.kind === "video";
  const clip = useClip(isVideo ? story.url : null, !held);
  const ready = isVideo ? clip.failed || (clip.playing && clip.length > 0) : shownId === storyId;
  // A video gets its own length, within reason.
  const lasts = isVideo && clip.length ? Math.min(30, Math.max(3, clip.length)) * 1000 : STORY_MS;

  const running = !!storyId && ready && !held && focused;
  useEffect(() => {
    if (!running) return;
    // From where it stopped to the end.
    progress.value = withTiming(
      1,
      { duration: lasts * (1 - progress.value), easing: Easing.linear },
      (done) => {
        if (done) scheduleOnRN(next);
      },
    );
    return () => cancelAnimation(progress);
  }, [running, storyId, take]); // eslint-disable-line react-hooks/exhaustive-deps

  const barStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  const remove = useAction(
    async (id: string) => {
      if (!userId || !group) return;
      await getApi().deleteStory(id, userId);
      toast.show("info", "Story removed");
      if (group.items.length <= 1) close();
      else setIndex((i) => Math.max(0, Math.min(i, group.items.length - 2)));
    },
    { title: "Couldn't remove it" },
  );
  const removeCurrent = () => {
    if (!story) return;
    setHeld(true);
    Alert.alert(
      "Remove story?",
      "This snap disappears for everyone.",
      [
        { text: "Keep", style: "cancel", onPress: () => setHeld(false) },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => remove.run(story.id).finally(() => setHeld(false)),
        },
      ],
      { cancelable: true, onDismiss: () => setHeld(false) },
    );
  };

  if (loading) {
    return (
      <View className="flex-1 bg-black">
        <Skeleton className="flex-1" />
      </View>
    );
  }

  if (!group || !story) {
    return (
      <View className="flex-1 items-center justify-center bg-black">
        <AppText className="text-white">Story expired</AppText>
        <AnimatedPressable onPress={close} className="mt-4">
          <AppText className="text-white/70">Close</AppText>
        </AnimatedPressable>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-black">
      {isVideo ? <ClipView clip={clip} style={{ position: "absolute", inset: 0 }} /> : <Image
        source={{ uri: story.url }}
        style={{ position: "absolute", width: "100%", height: "100%" }}
        contentFit="cover"
        transition={120}
        onLoad={() => setShownId(story.id)}
        // Broken: don't get stuck on it.
        onError={() => {
          setShownId(story.id);
          setBrokenId(story.id);
        }}
      />}
      {(brokenId === story.id || clip.failed) && (
        <View className="absolute inset-0 items-center justify-center px-8">
          <AppText className="text-center text-white/70">{"This one didn't load. On to the next."}</AppText>
        </View>
      )}
      <LinearGradient
        colors={[photoShade.half, photoShade.none, photoShade.half]}
        locations={[0, 0.25, 1]}
        className="absolute inset-0"
      />

      <Pressable
        className="absolute inset-y-0 left-0 w-1/3"
        onPress={prev}
        onLongPress={() => setHeld(true)}
        onPressOut={() => setHeld(false)}
      />
      <Pressable
        className="absolute inset-y-0 right-0 w-2/3"
        onPress={next}
        onLongPress={() => setHeld(true)}
        onPressOut={() => setHeld(false)}
      />

      <View
        className="absolute inset-x-3 flex-row gap-1"
        style={{ top: insets.top + 8 }}
      >
        {group.items.map((s, i) => (
          <View
            key={s.id}
            className="h-1 flex-1 overflow-hidden rounded-full bg-white/35"
          >
            {i < index ? (
              <View className="h-full w-full bg-white" />
            ) : i === index ? (
              <Animated.View className="h-full bg-white" style={barStyle} />
            ) : null}
          </View>
        ))}
      </View>

      <View
        className="absolute inset-x-3 flex-row items-center gap-2.5"
        style={{ top: insets.top + 20 }}
      >
        <Avatar uri={group.owner.avatarUrl} name={group.owner.displayName} size="sm" />
        <View className="flex-1">
          <AppText variant="bodySemibold" className="text-white">
            {isMine ? "Your story" : group.owner.displayName}
          </AppText>
          <AppText variant="micro" className="text-white">
            {fromNow(story.createdAt)}
            {story.eventTitle ? `, at ${story.eventTitle}` : ""}
          </AppText>
        </View>
        {isMine && (
          <>
            <IconButton
              icon="plus"
              label="Add to your story"
              look="glass"
              size={44}
              onPress={() => router.push("/story/new")}
            />
            <IconButton
              icon="remove"
              label="Remove this story"
              look="glass"
              size={44}
              onPress={removeCurrent}
            />
          </>
        )}
        <IconButton icon="close" label="Close" look="glass" size={44} onPress={close} />
      </View>

      {isVideo ? (
        <ClipButtons clip={clip} style={{ position: "absolute", right: 12, top: insets.top + 76 }} />
      ) : null}

      {story.eventId && (
        <AnimatedPressable
          onPress={() => {
            close();
            router.push(`/event/${story.eventId}`);
          }}
          className="absolute inset-x-10 flex-row items-center justify-center gap-2 min-h-[48px] rounded-md border border-white/45 bg-black/55 px-4 py-2.5"
          style={{ bottom: insets.bottom + 20, maxWidth: width - 80 }}
        >
          <Icon name="doorOpen" size={20} color={palettes.pastel.dark.onPhoto} paint={null} />
          <AppText variant="captionMedium" className="shrink text-white" numberOfLines={1}>
            Go to {story.eventTitle}
          </AppText>
        </AnimatedPressable>
      )}
    </View>
  );
}
