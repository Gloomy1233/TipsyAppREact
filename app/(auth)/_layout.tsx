import React from "react";
import { Stack } from "expo-router";
import { screenBoundary } from "@/components/ErrorBoundary";
import { Page } from "@/components/shell/Page";

const screenLayout = ({ children, route }: Parameters<typeof screenBoundary>[0]) =>
  screenBoundary({ route, children: <Page name={route.name}>{children}</Page> });

export default function AuthLayout() {
  return (
    <Stack
      screenLayout={screenLayout}
      screenOptions={{ headerShown: false, animation: "slide_from_right" }}
    >
      <Stack.Screen name="welcome" options={{ animation: "fade" }} />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}
