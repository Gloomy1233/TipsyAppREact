import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { Door, type DoorProps } from "@/components/door/Door";
import { AnimatedPressable } from "@/components/ui";
import { copy } from "@/copy";
import type { Ring, useKnocking } from "@/hooks/useKnock";
import { useScreenReader } from "@/hooks/useScreenReader";
import { useTheme } from "@/theme/ThemeProvider";

const RING = 72;

/** It spreads from the finger, once. */
function Ripple({ x, y }: Ring) {
  const { palette } = useTheme();
  const spread = useSharedValue(0);
  useEffect(() => spread.set(withTiming(1, { duration: 450 })), [spread]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.7 * (1 - spread.get()),
    transform: [{ scale: 0.2 + spread.get() * 0.8 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: x - RING / 2,
          top: y - RING / 2,
          width: RING,
          height: RING,
          borderRadius: RING,
          borderWidth: 3,
          borderColor: palette.ink,
        },
        style,
      ]}
    />
  );
}

/** A door you can knock on, with as many fingers as you like. */
export function KnockDoor({
  knocking,
  sent,
  ...door
}: { knocking: ReturnType<typeof useKnocking>; sent: boolean } & DoorProps) {
  const reduced = useReducedMotion();
  const spoken = useScreenReader();
  const { knock, done, rings, push, tap } = knocking;
  const middle = (door.size ?? 64) / 2;
  const count = knock ? knock.length + 1 : 0;
  return (
    <AnimatedPressable
      pressScale={1}
      disabled={sent}
      isStatus
      accessible={!sent}
      accessibilityLabel={copy.knock.optional(count)}
      accessibilityHint={done ? copy.knock.playsIt : copy.knock.everyTapIsAKnock}
      // As the finger lands and not when it leaves, and for a second finger too.
      onTouchStart={
        sent || spoken
          ? undefined
          : ({ nativeEvent: e }) => tap(e.timestamp || Date.now(), e.locationX, e.locationY)
      }
      // A screen reader taps without touching.
      onPress={spoken ? () => tap(Date.now(), middle, middle) : undefined}
    >
      <View pointerEvents="none">
        <Door {...door} push={push} />
      </View>
      {reduced ? null : rings.map((ring) => <Ripple {...ring} key={ring.key} />)}
    </AnimatedPressable>
  );
}
