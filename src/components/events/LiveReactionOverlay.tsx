import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { getApi } from "@/services/api";
import { reportError } from "@/services/errors";
import { REACTION_EMOJIS } from "@/constants/events";
import { useMyUserId } from "@/store/authStore";
import { AnimatedPressable, AppText } from "@/components/ui";

interface Floater {
  key: number;
  emoji: string;
  x: number;
}

function FloatingEmoji({
  emoji,
  x,
  onDone,
}: {
  emoji: string;
  x: number;
  onDone: () => void;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(
      1,
      { duration: 2600, easing: Easing.out(Easing.quad) },
      (finished) => {
        if (finished) runOnJS(onDone)();
      },
    );
  }, [onDone, progress]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: -progress.value * 420 },
      {
        translateX:
          Math.sin(progress.value * Math.PI * 2.5) * 26,
      },
      { scale: 0.9 + progress.value * 0.5 },
    ],
    opacity: progress.value < 0.75 ? 1 : (1 - progress.value) * 4,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      className="absolute bottom-24"
      style={[{ left: x }, style]}
    >
      <AppText style={{ fontSize: 30 }}>{emoji}</AppText>
    </Animated.View>
  );
}

/**
 * Live reactions: emoji bar + floating emoji stream (mine and everyone
 * else's, via the realtime reaction channel).
 */
export function LiveReactionOverlay({ eventId }: { eventId: string }) {
  const userId = useMyUserId();
  const { width } = useWindowDimensions();
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const counter = useRef(0);

  const spawn = useCallback(
    (emoji: string) => {
      const key = ++counter.current;
      const x = width * 0.62 + Math.random() * (width * 0.28);
      setFloaters((prev) => [...prev.slice(-14), { key, emoji, x }]);
    },
    [width],
  );

  useEffect(() => {
    const unsub = getApi().subscribeLiveReactions(eventId, (r) => {
      // Mine floated up when I tapped it.
      if (r.userId !== userId) spawn(r.emoji);
    });
    return unsub;
  }, [eventId, spawn, userId]);

  const send = (emoji: string) => {
    if (!userId) return;
    spawn(emoji);
    // A lost heart isn't worth a message.
    getApi()
      .sendLiveReaction(eventId, userId, emoji)
      .catch((e) => reportError(e, "live reaction"));
  };

  return (
    <>
      {floaters.map((f) => (
        <FloatingEmoji
          key={f.key}
          emoji={f.emoji}
          x={f.x}
          onDone={() =>
            setFloaters((prev) => prev.filter((p) => p.key !== f.key))
          }
        />
      ))}
      <View className="flex-row items-center justify-center gap-1 px-2">
        {REACTION_EMOJIS.map((emoji) => (
          <AnimatedPressable
            key={emoji}
            haptic="light"
            pressScale={0.7}
            onPress={() => send(emoji)}
            className="h-10 w-10 items-center justify-center rounded-full bg-white/10"
          >
            <AppText style={{ fontSize: 20 }}>{emoji}</AppText>
          </AnimatedPressable>
        ))}
      </View>
    </>
  );
}
