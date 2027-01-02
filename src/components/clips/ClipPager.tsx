import React, { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View, type ViewToken } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { Icon } from "@/components/icons/Icon";
import { ClipView } from "@/components/media/Clip";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import { AppText, Button, IconButton } from "@/components/ui";
import { copy } from "@/copy";
import { useClip } from "@/hooks/useClip";
import { TWO_COLUMNS } from "@/hooks/useFrame";
import { useTheme } from "@/theme/ThemeProvider";
import { photoShade } from "@/theme/palette";
import type { EventCategory } from "@/types/models";
import { safeMediaUrl } from "@/utils/mediaUrl";

export interface Reel {
  id: string;
  photo: string | null;
  video: string | null;
  /** What hangs there when there is no picture. */
  category: EventCategory;
}

/** A still comes a little closer while you look at it, so a page without a video isn't dead. */
const CLOSER_MS = 9000;

function Still({ reel, active, width, height }: { reel: Reel; active: boolean; width: number; height: number }) {
  const reduced = useReducedMotion();
  const near = useSharedValue(0);
  useEffect(() => {
    near.set(active && !reduced ? withTiming(1, { duration: CLOSER_MS }) : 0);
  }, [active, reduced, near]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + near.get() * 0.08 }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <PartyPhoto seed={reel.id} category={reel.category} coverUrl={reel.photo} width={width} height={height} />
    </Animated.View>
  );
}

function ReelPage({ reel, active, width, height, muted, onSound, children }: { reel: Reel; active: boolean; width: number; height: number; muted: boolean; onSound: () => void; children: React.ReactNode }) {
  const video = safeMediaUrl(reel.video);
  const clip = useClip(video, active);
  const { palette } = useTheme();
  const { player } = clip;
  // One switch for all of them: whoever turned the sound on wants it on the next one too.
  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);
  return (
    <View style={{ width, height }} className="overflow-hidden bg-app">
      <Still reel={reel} active={active} width={width} height={height} />
      {video ? <ClipView clip={clip} style={StyleSheet.absoluteFill} /> : null}
      <LinearGradient colors={[photoShade.half, photoShade.none, photoShade.none, photoShade.deep]} locations={[0, 0.2, 0.45, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      {video ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel={clip.playing ? copy.clip.pauseTheVideo : copy.clip.playTheVideo}
          onPress={clip.togglePlay}
          className="items-center justify-center"
        >
          {active && !clip.playing && !clip.failed ? <Icon name="play" size={64} color={palette.onPhoto} paint={null} /> : null}
        </Pressable>
      ) : null}
      <View pointerEvents="box-none" className="absolute inset-x-0 bottom-0">
        {children}
      </View>
      {video && !clip.failed ? (
        <View className="absolute right-4" style={{ top: 72 }}>
          <IconButton icon={muted ? "soundOff" : "soundOn"} label={muted ? copy.clip.soundOn : copy.clip.soundOff} look="glass" onPress={onSound} />
        </View>
      ) : null}
    </View>
  );
}

const SEEN = { itemVisiblePercentThreshold: 60 };

/** One thing at a time, as large as the screen. Swipe up for the next. Only the one you see plays. */
export function ClipPager<T extends Reel>({ reels, startId, bottom = 0, children, onEnd }: { reels: T[]; startId?: string; /** What stays free under the words. */ bottom?: number; children: (reel: T) => React.ReactNode; onEnd?: () => void }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const start = Math.max(0, reels.findIndex((r) => r.id === startId));
  const [active, setActive] = useState(start);
  const wide = useWindowDimensions().width >= TWO_COLUMNS;
  const [muted, setMuted] = useState(true);
  const list = useRef<FlatList<T>>(null);
  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const index = viewableItems[0]?.index;
    if (typeof index === "number") setActive(index);
  }).current;
  const draw = useCallback(
    ({ item, index }: { item: T; index: number }) =>
      size ? (
        <ReelPage reel={item} active={index === active} width={size.width} height={size.height} muted={muted} onSound={() => setMuted((m) => !m)}>
          <View style={{ paddingBottom: bottom }}>
            {children(item)}
            {wide && index < reels.length - 1 ? (
              // With a mouse nobody swipes.
              <Button
                title={copy.clips.nextOne}
                variant="glass"
                size="sm"
                className="mt-3 self-center"
                onPress={() => list.current?.scrollToIndex({ index: index + 1, animated: true })}
              />
            ) : index === 0 && reels.length > 1 && active === 0 ? (
              <AppText variant="captionMedium" className="pb-1 pt-3 text-center text-white">
                {copy.clips.swipeUp}
              </AppText>
            ) : null}
          </View>
        </ReelPage>
      ) : null,
    [size, active, muted, children, bottom, reels.length, wide],
  );
  return (
    <View
      className="flex-1"
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: Math.round(layout.width), height: Math.round(layout.height) })}
    >
      {size ? (
        <FlatList
          // Another height is another list: the pages would no longer meet the edges.
          key={size.height}
          ref={list}
          data={reels}
          keyExtractor={(r) => r.id}
          renderItem={draw}
          extraData={active}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          initialScrollIndex={start}
          getItemLayout={(_, index) => ({ length: size.height, offset: size.height * index, index })}
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          viewabilityConfig={SEEN}
          onViewableItemsChanged={onViewable}
          onEndReached={onEnd}
          onEndReachedThreshold={2}
        />
      ) : null}
    </View>
  );
}
