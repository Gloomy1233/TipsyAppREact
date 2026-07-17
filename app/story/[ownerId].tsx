import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Plus, Trash2, X } from "lucide-react-native";
import { useStories } from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { fromNow } from "@/utils/datetime";
import { AnimatedPressable, AppText, Avatar, useToast } from "@/components/ui";

const STORY_MS = 5000;

export default function StoryViewer() {
  const { ownerId } = useLocalSearchParams<{ ownerId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const userId = useMyUserId();
  const toast = useToast();
  const { groups } = useStories();

  const group = useMemo(
    () => groups.find((g) => g.ownerId === ownerId),
    [groups, ownerId],
  );
  const isMine = Boolean(group?.isMine);
  const [index, setIndex] = useState(0);
  const progress = useSharedValue(0);
  const paused = useRef(false);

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
    else progress.value = 0;
  }, [index, progress]);

  useEffect(() => {
    if (!story) return;
    if (userId) getApi().markStoryViewed(story.id, userId);
    progress.value = 0;
    progress.value = withTiming(
      1,
      { duration: STORY_MS, easing: Easing.linear },
      (done) => {
        if (done) runOnJS(next)();
      },
    );
    return () => cancelAnimation(progress);
  }, [story?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const barStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  const removeCurrent = () => {
    if (!story || !userId) return;
    Alert.alert("Remove story?", "This snap disappears for everyone.", [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            cancelAnimation(progress);
            await getApi().deleteStory(story.id, userId);
            toast.show("info", "Story removed");
            if (!group || group.items.length <= 1) close();
            else setIndex((i) => Math.max(0, Math.min(i, group.items.length - 2)));
          } catch (e) {
            toast.show("error", "Couldn't remove", (e as Error).message);
          }
        },
      },
    ]);
  };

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
      <Image
        source={{ uri: story.url }}
        style={{ position: "absolute", width: "100%", height: "100%" }}
        contentFit="cover"
        transition={120}
      />
      <LinearGradient
        colors={["rgba(0,0,0,0.55)", "transparent", "rgba(0,0,0,0.45)"]}
        locations={[0, 0.25, 1]}
        className="absolute inset-0"
      />

      <Pressable
        className="absolute inset-y-0 left-0 w-1/3"
        onPress={prev}
        onLongPress={() => {
          paused.current = true;
          cancelAnimation(progress);
        }}
        onPressOut={() => {
          if (paused.current) {
            paused.current = false;
            progress.value = withTiming(
              1,
              {
                duration: STORY_MS * (1 - progress.value),
                easing: Easing.linear,
              },
              (done) => {
                if (done) runOnJS(next)();
              },
            );
          }
        }}
      />
      <Pressable className="absolute inset-y-0 right-0 w-2/3" onPress={next} />

      <View
        className="absolute inset-x-3 flex-row gap-1"
        style={{ top: insets.top + 8 }}
      >
        {group.items.map((s, i) => (
          <View
            key={s.id}
            className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30"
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
          <AppText variant="micro" className="text-white/70">
            {fromNow(story.createdAt)}
            {story.eventTitle ? ` · at ${story.eventTitle}` : ""}
          </AppText>
        </View>
        {isMine && (
          <>
            <AnimatedPressable
              onPress={() => {
                cancelAnimation(progress);
                router.push("/story/new");
              }}
              hitSlop={10}
              className="rounded-full bg-white/15 p-2"
            >
              <Plus size={20} color="#FFF" />
            </AnimatedPressable>
            <AnimatedPressable
              onPress={removeCurrent}
              hitSlop={10}
              className="rounded-full bg-white/15 p-2"
            >
              <Trash2 size={20} color="#FFF" />
            </AnimatedPressable>
          </>
        )}
        <AnimatedPressable onPress={close} hitSlop={10} className="p-1">
          <X size={24} color="#FFF" />
        </AnimatedPressable>
      </View>

      {story.eventId && (
        <AnimatedPressable
          onPress={() => {
            close();
            router.push(`/event/${story.eventId}`);
          }}
          className="absolute inset-x-10 flex-row items-center justify-center gap-2 rounded-full border border-white/25 bg-white/15 py-3"
          style={{ bottom: insets.bottom + 20, maxWidth: width - 80 }}
        >
          <AppText variant="captionMedium" className="text-white" numberOfLines={1}>
            🎉 {story.eventTitle} — view event
          </AppText>
        </AnimatedPressable>
      )}
    </View>
  );
}
