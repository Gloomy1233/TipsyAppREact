import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/icons/Icon";
import { AppText, Button } from "@/components/ui";
import { ClockBar } from "@/components/ui/ClockBar";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { TWO_COLUMNS, useFrame } from "@/hooks/useFrame";
import { useAuthStore } from "@/store/authStore";
import { arrive } from "@/theme/motion";
import { photoShade } from "@/theme/palette";
import { ForceTheme, useTheme } from "@/theme/ThemeProvider";

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?q=75&w=1400&auto=format&fit=crop`;
/** One night out: the crowd, a dancefloor, a table of friends, a terrace. */
const NIGHTS = ["1492684223066-81342ee5ff30", "1516450360452-9312f5e86fc7", "1529156069898-49953e39b3ac", "1533174072545-7a4b6ad7a6c3"].map(photo);
const STAY_MS = 6500;
const FADE_MS = 1400;

/** One picture of the night. It comes up slowly and drifts a little closer while it is there. */
function Night({ uri, shown }: { uri: string; shown: boolean }) {
  const reduced = useReducedMotion();
  const seen = useSharedValue(shown ? 1 : 0);
  const near = useSharedValue(0);
  useEffect(() => {
    seen.set(reduced ? Number(shown) : withTiming(Number(shown), { duration: FADE_MS }));
    if (reduced) return;
    // Back to where it began only once nobody sees it.
    near.set(shown ? withTiming(1, { duration: STAY_MS + FADE_MS }) : withDelay(FADE_MS, withTiming(0, { duration: 0 })));
  }, [shown, reduced, seen, near]);
  const style = useAnimatedStyle(() => ({ opacity: seen.get(), transform: [{ scale: 1 + near.get() * 0.07 }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
    </Animated.View>
  );
}

/** The night behind everything, one picture after the other. With less movement, or without a signal, only the first. */
function Nights() {
  const reduced = useReducedMotion();
  const [turns, setTurns] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => setTurns((n) => n + 1), STAY_MS);
    return () => clearInterval(timer);
  }, [reduced]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* The next one is there already, so it never comes up half loaded, and the last one stays while it fades. */}
      {NIGHTS.map((uri, i) => (i <= turns + 1 ? <Night key={uri} uri={uri} shown={i === turns % NIGHTS.length} /> : null))}
      <LinearGradient colors={[photoShade.half, photoShade.half, photoShade.deep, photoShade.deep]} locations={[0, 0.35, 0.78, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

const STEPS: { icon: IconName; title: string }[] = [
  { icon: "explore", title: copy.welcome.steps.find },
  { icon: "send", title: copy.welcome.steps.ask },
  { icon: "doorOpen", title: copy.welcome.steps.arrive },
];

/** How the whole app goes, in three pictures and nine words. */
function HowItGoes() {
  return (
    <View className="flex-row gap-2.5">
      {STEPS.map(({ icon, title }, i) => (
        <View key={title} accessible className="flex-1 gap-1.5 rounded-lg bg-black/45 p-3">
          <View className="flex-row items-center justify-between">
            <Icon name={icon} size={24} />
            <AppText variant="micro" className="text-white/70">
              {i + 1}
            </AppText>
          </View>
          <AppText variant="captionMedium" maxFontSizeMultiplier={1.4} className="text-white">
            {title}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** What a night looks like, what the app does for it, and three ways in. */
function Intro() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const frame = useFrame();
  const { palette } = useTheme();
  const wide = frame.width >= TWO_COLUMNS;
  const demo = useAction(useAuthStore.getState().signInAsDemo, { title: copy.welcome.theDemoWontOpen });
  return (
    <View className="flex-1 bg-app">
      <Nights />
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end", paddingTop: insets.top + 24, paddingBottom: insets.bottom + (wide ? 56 : 20), paddingHorizontal: wide ? 72 : 24 }}
      >
        <View className="w-full max-w-[460px] gap-6">
          <Animated.View entering={arrive.rise} className="gap-3">
            <View className="flex-row items-center gap-3">
              <Image source={require("../../assets/icon.png")} style={{ width: 48, height: 48, borderRadius: 14 }} accessible={false} />
              <AppText variant="title" className="text-white">
                {copy.welcome.tipsy}
              </AppText>
            </View>
            <AppText variant="hero" accessibilityRole="header" className="text-[52px] leading-[54px] text-white">
              {copy.welcome.findYourNight}
            </AppText>
            <AppText className="text-white/90">{copy.welcome.findPartiesNearYou}</AppText>
          </Animated.View>
          <Animated.View entering={arrive.rise.delay(120)}>
            <HowItGoes />
          </Animated.View>
          <Animated.View entering={arrive.rise.delay(220)} className="gap-3">
            <Button title={copy.welcome.createAccount} size="lg" fullWidth onPress={() => router.push("/(auth)/register")} />
            <Button title={copy.welcome.signIn} variant="glass" size="lg" fullWidth onPress={() => router.push("/(auth)/login")} />
            <Button title={copy.welcome.exploreTheDemo} variant="glass" icon="explore" size="lg" fullWidth loading={demo.busy} onPress={() => demo.run()} />
            <AppText variant="caption" className="text-center text-white/80">
              {copy.welcome.aMadeUpAthens}
            </AppText>
            <Button title={copy.namedKeys.gotACode} variant="ghost" size="sm" icon="key" className="self-center" onPress={() => router.push("/invite")} />
          </Animated.View>
        </View>
      </ScrollView>
      <ClockBar style={palette.isDark ? "light" : "dark"} />
    </View>
  );
}

export default function Welcome() {
  return (
    <ForceTheme name="dark">
      <Intro />
    </ForceTheme>
  );
}
