import React from "react";
import { View } from "react-native";
import { Redirect } from "expo-router";
import { Loader } from "@/components/ui";
import { useAuthStore } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";

/** The crossroads: everyone who isn't where they may be ends up here. */
export default function Index() {
  const { lookChosen } = useTheme();
  const userId = useAuthStore((s) => s.userId);
  const profileMissing = useAuthStore((s) => s.profileMissing);

  if (!lookChosen) return <Redirect href="/look" />;
  // Not known yet, which isn't the same as signed out.
  if (userId === undefined) {
    return (
      <View className="flex-1 items-center justify-center bg-app">
        <Loader size={28} />
      </View>
    );
  }
  if (!userId) return <Redirect href="/(auth)/welcome" />;
  if (profileMissing) return <Redirect href="/(setup)/finish-profile" />;
  return <Redirect href="/(tabs)/home" />;
}
