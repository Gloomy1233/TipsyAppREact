import React, { useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, withTiming } from "react-native-reanimated";
import { VideoView } from "expo-video";
import type { Clip } from "@/hooks/useClip";
import { duration } from "@/theme/motion";
import { IconButton } from "@/components/ui";
import { copy } from "@/copy";

/** The moving picture. Lies over its still, and shows once there is something to show. */
export function ClipView({
  clip,
  fit = "cover",
  style,
}: {
  clip: Clip;
  fit?: "cover" | "contain";
  style?: StyleProp<ViewStyle>;
}) {
  const [shown, setShown] = useState<Clip["player"] | null>(null);
  const seen = shown === clip.player && !clip.failed;
  const fade = useAnimatedStyle(() => ({
    opacity: withTiming(seen ? 1 : 0, { duration: duration.quick }),
  }));
  return (
    <Animated.View pointerEvents="none" style={[style, fade]}>
      <VideoView
        player={clip.player}
        nativeControls={false}
        contentFit={fit}
        // The other kind can't lie under a gradient or have round corners.
        surfaceType="textureView"
        onFirstFrameRender={() => setShown(clip.player)}
        style={{ flex: 1 }}
      />
    </Animated.View>
  );
}

/** Stop and sound. Nothing for a video that doesn't load: its still is there. */
export function ClipButtons({ clip, style }: { clip: Clip; style?: StyleProp<ViewStyle> }) {
  if (clip.failed) return null;
  return (
    <View className="flex-row gap-2" style={style}>
      <IconButton
        icon={clip.playing ? "pause" : "play"}
        label={clip.playing ? copy.clip.pauseTheVideo : copy.clip.playTheVideo}
        look="glass"
        onPress={clip.togglePlay}
      />
      <IconButton
        icon={clip.muted ? "soundOff" : "soundOn"}
        label={clip.muted ? copy.clip.soundOn : copy.clip.soundOff}
        look="glass"
        onPress={clip.toggleSound}
      />
    </View>
  );
}
