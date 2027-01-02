import React, { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  ReduceMotion,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useFrame } from "@/hooks/useFrame";
import { ease } from "@/theme/motion";
import { getApi } from "@/services/api";
import { reportError } from "@/services/errors";
import { REACTION_EMOJIS } from "@/constants/events";
import { useMyUserId } from "@/store/authStore";
import { AnimatedPressable, AppText } from "@/components/ui";
import { copy } from "@/copy";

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
  const reduced = useReducedMotion();

  useEffect(() => {
    progress.set(
      // Kept moving when the phone asks for less, but only to fade in place.
      withTiming(1, { duration: 2600, easing: ease.out, reduceMotion: ReduceMotion.Never }, (finished) => {
        if (finished) scheduleOnRN(onDone);
      }),
    );
  }, [onDone, progress]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: reduced ? -60 : -progress.get() * 420 },
      {
        translateX: reduced ? 0 : Math.sin(progress.get() * Math.PI * 2.5) * 26,
      },
      { scale: reduced ? 1 : 0.9 + progress.get() * 0.5 },
    ],
    opacity: progress.get() < 0.75 ? 1 : (1 - progress.get()) * 4,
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
export function LiveReactions({ eventId }: { eventId: string }) {
  const userId = useMyUserId();
  const { width } = useFrame();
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
      <AppText variant="micro" className="text-center">
        {copy.liveReactions.everybodySees}
      </AppText>
      <View className="flex-row items-center">
        {REACTION_EMOJIS.map((emoji) => (
          <AnimatedPressable
            key={emoji}
            accessibilityLabel={copy.liveReactions.send(emoji)}
            haptic="light"
            pressScale={0.7}
            onPress={() => send(emoji)}
            className="h-12 flex-1 items-center justify-center"
          >
            <AppText maxFontSizeMultiplier={1.3} className="text-[24px] leading-[32px]">
              {emoji}
            </AppText>
          </AnimatedPressable>
        ))}
      </View>
    </>
  );
}
