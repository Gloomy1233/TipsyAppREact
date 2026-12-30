import React from "react";
import { Stack } from "expo-router";
import { screenBoundary } from "@/components/ErrorBoundary";

/** What a signed-in person still has to fill in before the app opens. */
export default function SetupLayout() {
  return (
    <Stack
      screenLayout={screenBoundary}
      screenOptions={{ headerShown: false, gestureEnabled: false, animation: "fade" }}
    />
  );
}
