import React, { useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { TipsyEvent } from "@/types/models";
import { useTheme } from "@/theme/ThemeProvider";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { ratioOf } from "@/utils/photoRatio";
import { useClip } from "@/hooks/useClip";
import { ClipButtons, ClipView } from "@/components/media/Clip";
import { PhotoViewer, WallFade } from "@/components/ui";
import { PartyPhoto } from "./PartyPhoto";
import { copy } from "@/copy";

/** How much of the photo lies behind the first words of the page. */
export const COVER_OVERLAP = 76;

/** As high as the photo needs to be whole, within reason. */
export function useCoverHeight(event: Pick<TipsyEvent, "coverUrl"> | null) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [measured, setMeasured] = useState<number>();
  const url = safeMediaUrl(event?.coverUrl);
  const ratio = measured ?? ratioOf(url) ?? 1.5;
  const whole = url ? width / ratio : 200;
  return {
    height: Math.round(Math.min(Math.max(whole, 210) + insets.top * 0.5, height * 0.6)),
    onRatio: setMeasured,
  };
}

/**
 * The top of a party's page: its whole photo, from edge to edge and up under
 * the clock, melting into the page where the name begins. A party with a video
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
  const { palette } = useTheme();
  const { width } = useWindowDimensions();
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
            sign={110}
            onRatio={onRatio}
          />
          {video ? <ClipView clip={clip} style={{ position: "absolute", width, height }} /> : null}
        </Pressable>
      </Animated.View>
      <WallFade color={palette.app} style={{ top: undefined, height: COVER_OVERLAP * 2.1 }} />
      {video ? (
        <ClipButtons clip={clip} style={{ position: "absolute", right: 16, bottom: COVER_OVERLAP + 6 }} />
      ) : null}
      <PhotoViewer url={open ? photo : null} label={copy.eventCover.photoOf(event.title)} onClose={() => setOpen(false)} />
    </View>
  );
}
