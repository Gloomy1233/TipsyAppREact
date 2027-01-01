import React, { useState } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFrame } from "@/hooks/useFrame";
import type { TipsyEvent } from "@/types/models";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { ratioOf } from "@/utils/photoRatio";
import { useClip } from "@/hooks/useClip";
import { ClipButtons, ClipView } from "@/components/media/Clip";
import { PhotoViewer } from "@/components/ui";
import { PartyPhoto } from "./PartyPhoto";
import { copy } from "@/copy";

/** How much of the photo lies behind the first words of the page. */
export const COVER_OVERLAP = 28;

/** As high as the photo needs to be whole, within reason. */
export function useCoverHeight(event: Pick<TipsyEvent, "coverUrl"> | null, room?: number) {
  const frame = useFrame();
  const { height } = frame;
  const width = room ?? frame.width;
  const insets = useSafeAreaInsets();
  const [measured, setMeasured] = useState<number>();
  const url = safeMediaUrl(event?.coverUrl);
  const ratio = measured ?? ratioOf(url) ?? 1.5;
  const whole = url ? width / ratio : 200;
  return {
    height: Math.round(Math.min(Math.max(whole, 210) + insets.top * 0.5, height * (room ? 0.46 : 0.6))),
    onRatio: setMeasured,
  };
}

/**
 * The top of a party's page: its whole photo, from edge to edge and up under
 * the clock. The page lies over its lower edge. A party with a video
 * plays it there, over its photo.
 */
export function EventCover({
  event,
  height,
  onRatio,
  scrolled,
}: {
  event: TipsyEvent;
  height: number;
  onRatio: (ratio: number) => void;
  scrolled: SharedValue<number>;
}) {
  const { width } = useFrame();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const photo = safeMediaUrl(event.coverUrl);
  const video = safeMediaUrl(event.coverVideoUrl);

  const [inSight, setInSight] = useState(true);
  useAnimatedReaction(
    () => scrolled.get() < height * 0.7,
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(setInSight, now);
    },
    [height],
  );
  const clip = useClip(video, inSight && !open);

  // The page slides over the photo, as if it stood further away.
  const far = useAnimatedStyle(() => ({
    transform: [{ translateY: reduced ? 0 : Math.max(0, scrolled.get()) * 0.4 }],
  }));

  return (
    <View className="overflow-hidden" style={{ height }}>
      <Animated.View style={far}>
        <Pressable
          disabled={!photo}
          accessible={!!photo}
          accessibilityRole="imagebutton"
          accessibilityLabel={copy.eventCover.seeTheWholePhoto}
          onPress={() => setOpen(true)}
        >
          <PartyPhoto
            category={event.category}
            coverUrl={event.coverUrl}
            width={width}
            height={height}
            seed={event.id}
            onRatio={onRatio}
          />
          {video ? <ClipView clip={clip} style={{ position: "absolute", width, height }} /> : null}
        </Pressable>
      </Animated.View>
      {video ? (
        <ClipButtons clip={clip} style={{ position: "absolute", right: 16, bottom: COVER_OVERLAP + 6 }} />
      ) : null}
      <PhotoViewer url={open ? photo : null} label={copy.eventCover.photoOf(event.title)} onClose={() => setOpen(false)} />
    </View>
  );
}
