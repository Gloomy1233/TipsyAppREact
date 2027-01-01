import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { useAwake } from "@/hooks/useAwake";
import { Icon } from "@/components/icons/Icon";
import { AppText, Button } from "@/components/ui";
import { copy } from "@/copy";
import { useTheme } from "@/theme/ThemeProvider";
import { goOff, tick as buzz } from "@/utils/haptics";

/** Nobody knows how long, the phone included. */
const SHORTEST = 10_000;
const LONGEST = 28_000;

/** The phone that goes round. It ticks faster and faster, and then it goes off. */
export function HotPhone({ prompt, failed, onBoom }: { prompt: string; /** It went off, and the others weren't told. */ failed: boolean; onBoom: () => void }) {
  useAwake();
  const { palette } = useTheme();
  const boom = useRef(onBoom);
  boom.current = onBoom;
  const beat = useSharedValue(1);
  useEffect(() => {
    const starts = Date.now();
    const lasts = SHORTEST + Math.random() * (LONGEST - SHORTEST);
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const gone = (Date.now() - starts) / lasts;
      if (gone >= 1) {
        void goOff();
        boom.current();
        return;
      }
      void buzz();
      beat.set(withSequence(withTiming(1.1, { duration: 70 }), withTiming(1, { duration: 160 })));
      timer = setTimeout(tick, 950 - 650 * gone);
    };
    timer = setTimeout(tick, 400);
    return () => clearTimeout(timer);
  }, [beat]);
  const beating = useAnimatedStyle(() => ({ transform: [{ scale: beat.get() }] }));
  return (
    <View className="items-center gap-6 rounded-xl p-6" style={{ backgroundColor: palette.paint.pistachio }}>
      <Animated.View style={beating}>
        <Icon name="timer" size={88} strokeWidth={1.5} onPaint />
      </Animated.View>
      <AppText variant="title" className="text-center text-on-paint">
        {prompt}
      </AppText>
      <AppText variant="bodySemibold" className="text-on-paint">
        {failed ? copy.games.boom : copy.games.passItOn}
      </AppText>
      {failed ? <Button title={copy.common.tryAgain} variant="secondary" onPress={onBoom} /> : null}
    </View>
  );
}
