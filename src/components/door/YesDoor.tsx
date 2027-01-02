import React, { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, BackHandler, Pressable, useWindowDimensions, View } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { Door } from "@/components/door/Door";
import { KnockDots } from "@/components/door/KnockDots";
import { Icon } from "@/components/icons/Icon";
import { AppText } from "@/components/ui";
import { categoryMeta } from "@/constants/events";
import { copy } from "@/copy";
import { SILENT, useBeat } from "@/hooks/useKnock";
import { useScreenReader } from "@/hooks/useScreenReader";
import { duration, ease, spring } from "@/theme/motion";
import { paintClass } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeProvider";
import { beams, cookie } from "@/utils/shapes";
import type { TipsyEvent } from "@/types/models";
import { opensWhen } from "@/utils/night";
import { cleanKnock, playKnock, squeeze } from "@/utils/knock";

/** All of it stays under three seconds, so a slow knock is told faster. */
const MINE_WITHIN = 1200;
const BREATH = 420;
const YES_GAP = 170;
/** The open door stays long enough to read what comes next. */
const STAY = 2200;

/**
 * The host said yes. Your own knock, a breath, two knocks from inside, and the
 * door opens. A tap goes straight on.
 */
export function YesDoor({
  event,
  knock,
  awake = true,
  waited = false,
  onDone,
}: {
  event: TipsyEvent;
  knock: unknown;
  /** Somebody looks. Until then the door stands closed. */
  awake?: boolean;
  /** It came while they looked, so it fades in. Otherwise it is there first, or the page gives it away. */
  waited?: boolean;
  onDone: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const { palette } = useTheme();
  const spoken = useScreenReader();
  const { icon, paint } = categoryMeta(event.category);
  const host = event.host.displayName.split(" ")[0]!;
  const opens = opensWhen(event);
  const [mine] = useState(() => {
    const clean = cleanKnock(knock);
    return clean && squeeze(clean, MINE_WITHIN);
  });
  const own = mine ? mine.length + 1 : 0;
  const { at, push, hit } = useBeat();
  const [open, setOpen] = useState(false);

  const there = useSharedValue(waited ? 0 : 1);
  const lit = useSharedValue(0);
  const near = useSharedValue(0);
  const boom = useSharedValue(0);
  const leaving = useRef(false);
  const finished = useRef(onDone);
  finished.current = onDone;
  // Fading is what is left for those who don't want movement, so it stays.
  const fade = (to: number, ms: number) =>
    withTiming(to, { duration: ms, easing: ease.out, reduceMotion: ReduceMotion.Never });

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    there.set(fade(0, duration.room));
    if (!reduced) near.set(withTiming(1, { duration: duration.room, easing: ease.inOut }));
    setTimeout(() => finished.current(), duration.room);
  }, [there, near, reduced]);

  useEffect(() => there.set(fade(1, duration.quick)), [there]);

  useEffect(() => {
    if (!awake || open) return;
    AccessibilityInfo.announceForAccessibility(copy.knock.letYouIn(host));
    let stop: (() => void) | undefined;
    let gone = false;
    const start = setTimeout(() => {
      stop = playKnock(
        mine ? [...mine, BREATH, YES_GAP] : [YES_GAP],
        (i) => {
          hit(i >= own);
          at.set(i);
        },
        () => !gone && setOpen(true),
      );
    }, duration.room);
    return () => {
      gone = true;
      at.set(SILENT);
      clearTimeout(start);
      stop?.();
    };
    // Put away halfway, it begins again. Nothing else starts it twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awake, open]);

  useEffect(() => {
    if (!open || !awake) return;
    lit.set(fade(1, duration.door));
    if (!reduced) boom.set(withSpring(1, spring.pop));
    // Nothing runs away from a screen reader.
    if (spoken) return;
    const timer = setTimeout(leave, duration.door + STAY);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, awake, spoken, leave]);

  useEffect(() => {
    if (!awake) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      leave();
      return true;
    });
    return () => sub.remove();
  }, [awake, leave]);

  const wall = useAnimatedStyle(() => ({ opacity: there.get() }));
  // Walking in: the door comes closer as it goes.
  const closer = useAnimatedStyle(() => ({ transform: [{ scale: 1 + near.get() * 0.25 }] }));
  const light = useAnimatedStyle(() => ({ transform: [{ scale: boom.get() }, { rotate: `${boom.get() * 40}deg` }] }));
  const words = useAnimatedStyle(() => ({ opacity: lit.get() }));
  const size = Math.min(width * 0.56, height * 0.3);
  const door = {
    size,
    paint,
    plate: event.title,
    sign: <Icon name={icon} size={size * 0.34} onPaint />,
  };

  return (
    <Animated.View className="absolute inset-0 overflow-hidden bg-app" style={wall} accessibilityViewIsModal>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy.knock.letYouIn(host)}
        accessibilityHint={copy.knock.goesToTheParty}
        className={`flex-1 items-center justify-center gap-8 px-6 ${paintClass[paint].wash}`}
        onPress={leave}
      >
        <Animated.View style={closer} className="items-center justify-center">
          <Animated.View pointerEvents="none" className="absolute" style={light}>
            <Svg width={size * 3.4} height={size * 3.4} viewBox="0 0 100 100">
              <Path d={beams(50, 50, 50, 11)} fill={palette.paint[paint]} opacity={0.55} />
              <Path d={cookie(50, 50, 27, 10, 0.14)} fill={palette.posters[0]!.pop} />
            </Svg>
          </Animated.View>
          <Door
            {...door}
            state={open && !reduced ? "open" : "closed"}
            push={push}
          />
          {reduced ? (
            <Animated.View className="absolute inset-0" style={words}>
              <Door {...door} state="open" />
            </Animated.View>
          ) : null}
        </Animated.View>
        <View className="items-center justify-center">
          <Animated.View className="items-center gap-1" style={words}>
            <AppText variant="hero" className="text-center">
              {copy.common.youreIn}
            </AppText>
            <AppText variant="bodyMedium" className="text-center">
              {copy.knock.letYouIn(host)}
            </AppText>
            <AppText className="pt-1 text-center">{opens ? copy.knock.addressOpens(opens) : copy.knock.addressIsThere}</AppText>
          </Animated.View>
          {mine && !open ? (
            <View className="absolute">
              <KnockDots knock={mine} at={at} size={12} width={220} />
            </View>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}
