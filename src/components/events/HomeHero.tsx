import React from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PlaceButton } from "@/components/places/LocationNotice";
import { AnimatedPressable, AppText } from "@/components/ui";
import { copy } from "@/copy";
import { arrive, spring } from "@/theme/motion";
import { useTheme } from "@/theme/ThemeProvider";
import type { EventCategory } from "@/types/models";
import { PartyPoster } from "./PartyPoster";

/** What the hour looks like, and what it says. */
function hourOf(hour: number): { art: EventCategory; paint: number; title: (name?: string) => string } {
  if (hour < 6) return { art: "afterparty", paint: 2, title: copy.home.stillUp };
  if (hour < 12) return { art: "outdoor", paint: 1, title: copy.home.morning };
  if (hour < 18) return { art: "rooftop", paint: 0, title: copy.home.afternoon };
  return { art: "clubbing", paint: 2, title: copy.home.evening };
}

/** The wall the top of Home is painted with, so that the clock can stand on it too. */
export const useHeroPaint = (hour: number) => useTheme().palette.posters[hourOf(hour).paint]!;

/**
 * The top of Home: what kind of night it is, as large as it gets. The picture
 * is a button. It turns, and opens the parties one by one, to swipe through.
 */
export function HomeHero({ hour, name, onSwipe, children }: { hour: number; name?: string; onSwipe?: () => void; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { palette } = useTheme();
  const colors = useHeroPaint(hour);
  const { art, paint, title } = hourOf(hour);
  const turn = useSharedValue(0);
  const turning = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));
  return (
    <View className="gap-4 rounded-b-xl px-5 pb-6" style={{ paddingTop: insets.top + 10, backgroundColor: colors.wall }}>
      <View className="flex-row items-center gap-2.5">
        <View className="flex-1">
          <PlaceButton color={colors.on} />
        </View>
        {children}
      </View>
      <View className="flex-row items-center gap-3">
        <AppText variant="hero" className="flex-1" style={{ color: colors.on }}>
          {title(name)}
        </AppText>
        {onSwipe ? (
          <Animated.View entering={arrive.pop}>
            <AnimatedPressable
              accessibilityLabel={copy.home.swipePartiesLabel}
              haptic="medium"
              pressScale={0.9}
              onPress={() => {
                if (!reduced) turn.set(withSequence(withSpring(360, spring.pop), withTiming(0, { duration: 0 })));
                onSwipe();
              }}
              className="items-center"
            >
              <Animated.View className="h-[116px] w-[116px] overflow-hidden rounded-full border-4" style={[{ borderColor: colors.pale }, turning]}>
                <PartyPoster category={art} colors={palette.posters[(paint + 1) % palette.posters.length]} />
              </Animated.View>
              <View className="-mt-4 rounded-pill px-3 py-1" style={{ backgroundColor: colors.pale }}>
                <AppText variant="captionMedium" maxFontSizeMultiplier={1.3} style={{ color: colors.deep }}>
                  {copy.home.swipeParties}
                </AppText>
              </View>
            </AnimatedPressable>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}
