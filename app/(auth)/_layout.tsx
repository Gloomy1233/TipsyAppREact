import React from "react";
import { Stack } from "expo-router";
import { screenBoundary } from "@/components/ErrorBoundary";

export default function AuthLayout() {
  return (
    <Stack
      screenLayout={screenBoundary}
      screenOptions={{ headerShown: false, animation: "slide_from_right" }}
    >
      <Stack.Screen name="welcome" options={{ animation: "fade" }} />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
