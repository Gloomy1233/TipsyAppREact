import React from "react";
import { ActivityIndicator, View } from "react-native";
import { Redirect } from "expo-router";
import { useAuthStore } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";

/** The crossroads: everyone who isn't where they may be ends up here. */
export default function Index() {
  const { palette, lookChosen } = useTheme();
  const userId = useAuthStore((s) => s.userId);
  const profileMissing = useAuthStore((s) => s.profileMissing);
  const onboarded = useAuthStore((s) => s.onboarded);

  if (!lookChosen) return <Redirect href="/look" />;
  // Not known yet, which isn't the same as signed out.
  if (userId === undefined) {
    return (
      <View className="flex-1 items-center justify-center bg-app">
        <ActivityIndicator color={palette.brand} />
      </View>
    );
  }
  if (!userId) return <Redirect href="/(auth)/welcome" />;
  if (profileMissing) return <Redirect href="/(setup)/finish-profile" />;
  if (!onboarded) return <Redirect href="/(setup)/onboarding" />;
  return <Redirect href="/(tabs)/home" />;
}
