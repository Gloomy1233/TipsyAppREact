import React from "react";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";

/** Moves whatever is in it a little with every knock: `push` of `useBeat`. */
export function Nudge({ push, children }: { push: SharedValue<number>; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: push.get() * -3 }, { scale: 1 + push.get() * 0.07 }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
