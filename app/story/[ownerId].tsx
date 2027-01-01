import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { ClockBar } from "@/components/ui/ClockBar";
import { useIsFocused } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { ClipButtons, ClipView } from "@/components/media/Clip";
import { ReportSheet } from "@/components/social/ReportSheet";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Button,
  Dialog,
  IconButton,
  Loader,
  Menu,
  NotAvailable,
  Waiting,
  useToast,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useClip } from "@/hooks/useClip";
import { useScreenReader } from "@/hooks/useScreenReader";
import { useStories } from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { reportError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import { ForceTheme } from "@/theme/ThemeProvider";
import { photoShade } from "@/theme/palette";
import { fromNow } from "@/utils/datetime";
import { goBack } from "@/utils/goBack";
import { copy } from "@/copy";

const STORY_MS = 5000;

type StoryGroup = ReturnType<typeof useStories>["groups"][number];

/** One person's last 24 hours. Tap to go on, hold to look longer. */
export default function StoryScreen() {
  const { ownerId } = useLocalSearchParams<{ ownerId: string }>();
  const { groups, loading, error, retry } = useStories();
  const group = groups.find((g) => g.ownerId === ownerId);

  if (group) {
    return (
      <ForceTheme name="dark">
        <ClockBar style="light" />
        <Stories group={group} />
      </ForceTheme>
    );
  }
  if (loading) {
    return (
      <Waiting label={copy.skeleton.loading} className="items-center justify-center">
        <Loader />
      </Waiting>
    );
  }
  return (
    <NotAvailable
      title={copy.story.thisStoryIsOver}
      message={copy.story.storiesStayUpFor}
      error={error}
      onRetry={retry}
    />
  );
}

/** How far along. The one that is on fills up; the others are full or empty. */
function Bars({ count, index, fill }: { count: number; index: number; fill: object }) {
  return (
    <View
      accessible
      accessibilityLabel={copy.story.storyOf(index + 1, count)}
      className="flex-row gap-1"
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/35">
          {i < index ? <View className="h-full w-full bg-white" /> : null}
          {i === index ? <Animated.View className="h-full bg-white" style={fill} /> : null}
        </View>
      ))}
    </View>
  );
}

function Stories({ group }: { group: StoryGroup }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = useMyUserId();
  const toast = useToast();
  const focused = useIsFocused();
  const reader = useScreenReader();

  // Mine start at the first, anyone else's at the first I haven't seen.
  const [index, setIndex] = useState(() =>
    group.isMine ? 0 : Math.max(0, group.items.findIndex((s) => !userId || !s.viewedBy.includes(userId))),
  );
  const story = group.items[Math.min(index, group.items.length - 1)]!;
  const at = group.items.indexOf(story);
  /** The story whose photo is on screen. The clock waits for it. */
  const [shownId, setShownId] = useState<string | null>(null);
  const [brokenId, setBrokenId] = useState<string | null>(null);
  const [held, setHeld] = useState(false);
  const [over, setOver] = useState<"menu" | "remove" | "report" | null>(null);
  const [take, setTake] = useState(0);
  const progress = useSharedValue(0);

  const next = useCallback(() => {
    if (at < group.items.length - 1) setIndex(at + 1);
    else goBack();
  }, [at, group.items.length]);
  const previous = () => (at > 0 ? setIndex(at - 1) : setTake((n) => n + 1));

  useEffect(() => {
    if (!userId) return;
    getApi()
      .markStoryViewed(story.id, userId)
      .catch((e) => reportError(e, "marking a story seen"));
  }, [story.id, userId]);

  const paused = held || over !== null;
  const isVideo = story.kind === "video";
  const clip = useClip(isVideo ? story.url : null, !paused);
  const broken = brokenId === story.id || clip.failed;
  const ready = broken || (isVideo ? clip.playing && clip.length > 0 : shownId === story.id);
  // A video gets its own length, within reason.
  const lasts = isVideo && clip.length ? Math.min(30, Math.max(3, clip.length)) * 1000 : STORY_MS;

  useEffect(() => {
    progress.set(0);
  }, [story.id, take, progress]);

  const running = ready && !paused && focused && !reader;
  useEffect(() => {
    if (!running) return;
    // From where it stopped to the end. It is a clock, so it also runs with reduced motion.
    progress.set(
      withTiming(
        1,
        {
          duration: lasts * (1 - progress.get()),
          easing: Easing.linear,
          reduceMotion: ReduceMotion.Never,
        },
        (done) => {
          if (done) scheduleOnRN(next);
        },
      ),
    );
    return () => cancelAnimation(progress);
  }, [running, story.id, take]); // eslint-disable-line react-hooks/exhaustive-deps
  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  const remove = useAction(
    async () => {
      if (!userId) return;
      const last = group.items.length <= 1;
      await getApi().deleteStory(story.id, userId);
      setOver(null);
      toast.show("info", copy.story.storyRemoved);
      if (last) goBack();
      else setIndex(Math.max(0, at - 1));
    },
    { title: copy.story.couldntRemoveIt },
  );

  const seenBy = useMemo(
    () => story.viewedBy.filter((id) => id !== group.ownerId).length,
    [story.viewedBy, group.ownerId],
  );
  const hold = { onLongPress: () => setHeld(true), onPressOut: () => setHeld(false), delayLongPress: 200 };
  const caption = [
    fromNow(story.createdAt),
    group.isMine && (seenBy ? copy.story.seenBy(seenBy) : copy.story.nobodyHasSeenIt),
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <View className="flex-1 bg-black">
      {isVideo ? (
        <ClipView clip={clip} style={{ position: "absolute", inset: 0 }} />
      ) : (
        <Image
          source={{ uri: story.url }}
          style={{ position: "absolute", width: "100%", height: "100%" }}
          contentFit="cover"
          transition={120}
          accessible={false}
          onLoad={() => setShownId(story.id)}
          // Broken: don't get stuck on it.
          onError={() => setBrokenId(story.id)}
        />
      )}
      {broken ? (
        <View className="absolute inset-0 items-center justify-center px-10">
          <AppText className="text-center text-white">{copy.story.thisOneDidntLoad}</AppText>
        </View>
      ) : null}
      <LinearGradient
        colors={[photoShade.half, photoShade.none, photoShade.half]}
        locations={[0, 0.25, 1]}
        className="absolute inset-0"
        pointerEvents="none"
      />

      <View className="flex-1 px-3" style={{ paddingTop: insets.top + 8 }}>
        <Bars count={group.items.length} index={at} fill={fill} />
        <View className="flex-row items-center gap-2 pt-2">
          <AnimatedPressable
            accessibilityLabel={copy.story.whoAndWhen(group.isMine, group.owner.displayName, caption)}
            accessibilityHint={copy.story.opensTheProfile}
            pressScale={1}
            pressOpacity={0.6}
            onPress={() => router.push(`/user/${group.ownerId}`)}
            className="min-h-[48px] flex-1 flex-row items-center gap-2.5"
          >
            <Avatar uri={group.owner.avatarUrl} name={group.owner.displayName} size="sm" />
            <View className="flex-1">
              <AppText variant="bodySemibold" className="text-white" numberOfLines={1}>
                {group.isMine ? copy.story.yourStory : group.owner.displayName}
              </AppText>
              <AppText variant="caption" className="text-white" numberOfLines={1}>
                {caption}
              </AppText>
            </View>
          </AnimatedPressable>
          <IconButton icon="more" label={copy.story.more} look="glass" onPress={() => setOver("menu")} />
          <IconButton icon="close" label={copy.story.closeTheStory} look="glass" onPress={goBack} />
        </View>
        {isVideo ? <ClipButtons clip={clip} style={{ alignSelf: "flex-end", paddingTop: 8 }} /> : null}

        <View className="flex-1 flex-row">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={at > 0 ? copy.story.previousStory : copy.story.fromTheStart}
            className="-ml-3 flex-1"
            onPress={previous}
            {...hold}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={at < group.items.length - 1 ? copy.story.nextStory : copy.story.done}
            className="-mr-3 flex-[2]"
            onPress={next}
            {...hold}
          />
        </View>
        {story.eventId ? (
          <Button
            title={copy.story.at(story.eventTitle)}
            accessibilityLabel={copy.story.goTo(story.eventTitle)}
            variant="glass"
            icon="doorOpen"
            className="self-center"
            // In its place: back from the party leads to where the story was opened.
            onPress={() => router.replace(`/event/${story.eventId}`)}
          />
        ) : null}
        <View style={{ height: insets.bottom + 20 }} />
      </View>

      <Menu
        visible={over === "menu"}
        onClose={() => setOver((now) => (now === "menu" ? null : now))}
        label={copy.story.story}
        items={
          group.isMine
            ? [
                { icon: "plus", title: copy.story.addAnother, onPress: () => router.push("/story/new") },
                { icon: "remove", title: copy.story.removeThisOne, danger: true, onPress: () => setOver("remove") },
              ]
            : [{ icon: "flag", title: copy.story.reportThisStory, danger: true, onPress: () => setOver("report") }]
        }
      />
      <ReportSheet target="story" id={story.id} visible={over === "report"} onClose={() => setOver(null)} />
      <Dialog
        visible={over === "remove"}
        onClose={() => setOver(null)}
        icon="photo"
        title={copy.story.askRemove}
        message={copy.story.itDisappearsForEveryone}
        confirmTitle={copy.common.remove}
        onConfirm={() => remove.run()}
        danger
        loading={remove.busy}
        error={remove.error}
        closeTitle={copy.story.keepIt}
      />
    </View>
  );
}
