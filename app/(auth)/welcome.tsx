import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthPage } from "@/components/auth/AuthPage";
import { HowItGoes, Nights, Tagline } from "@/components/auth/Nights";
import { AppText, Button } from "@/components/ui";
import { ClockBar } from "@/components/ui/ClockBar";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useWayIn } from "@/hooks/useFrame";
import { useAuthStore } from "@/store/authStore";
import { arrive } from "@/theme/motion";
import { ForceTheme, useTheme } from "@/theme/ThemeProvider";

/** Three ways in, and one more with a code. */
function Ways({ onPhoto = false }: { onPhoto?: boolean }) {
  const router = useRouter();
  const demo = useAction(useAuthStore.getState().signInAsDemo, { title: copy.welcome.theDemoWontOpen });
  const other = onPhoto ? "glass" : "secondary";
  return (
    <View className="gap-3">
      <Button title={copy.welcome.createAccount} size="lg" fullWidth onPress={() => router.push("/(auth)/register")} />
      <Button title={copy.welcome.signIn} variant={other} size="lg" fullWidth onPress={() => router.push("/(auth)/login")} />
      <Button title={copy.welcome.exploreTheDemo} variant={other} icon="explore" size="lg" fullWidth loading={demo.busy} onPress={() => demo.run()} />
      <AppText variant="caption" className={onPhoto ? "text-center text-white/80" : "text-center"}>
        {copy.welcome.aMadeUpAthens}
      </AppText>
      <Button title={copy.namedKeys.gotACode} variant="ghost" size="sm" icon="key" className="self-center" onPress={() => router.push("/invite")} />
    </View>
  );
}

/** What a night looks like, what the app does for it, and the ways in. */
function Intro() {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  return (
    <View className="flex-1 bg-app">
      <Nights />
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end", alignItems: "center", paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20, paddingHorizontal: 24 }}
      >
        <View className="w-full max-w-[460px] gap-6">
          <Tagline />
          <Animated.View entering={arrive.rise.delay(120)}>
            <HowItGoes />
          </Animated.View>
          <Animated.View entering={arrive.rise.delay(220)}>
            <Ways onPhoto />
          </Animated.View>
        </View>
      </ScrollView>
      <ClockBar style={palette.isDark ? "light" : "dark"} />
    </View>
  );
}

export default function Welcome() {
  // In a wide window the night stands beside this page already: `(auth)/_layout.tsx`.
  if (useWayIn() === "beside")
    return (
      <AuthPage title={copy.welcome.comeOnIn} text={copy.welcome.newOrBack} first>
        <Ways />
      </AuthPage>
    );
  return (
    <ForceTheme name="dark">
      <Intro />
    </ForceTheme>
  );
}
