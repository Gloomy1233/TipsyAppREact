import React from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
import { NightSide } from "@/components/auth/Nights";
import { screenBoundary } from "@/components/ErrorBoundary";
import { Page } from "@/components/shell/Page";
import { FrameWidth, useFrame, useWayIn } from "@/hooks/useFrame";

const screenLayout = ({ children, route }: Parameters<typeof screenBoundary>[0]) =>
  screenBoundary({ route, children: <Page name={route.name}>{children}</Page> });

/** In a wide window the night is on the left and stays there, and only the right side changes. */
export default function AuthLayout() {
  const { width } = useFrame();
  const beside = useWayIn() === "beside";
  const room = beside ? Math.round(Math.min(600, Math.max(440, width * 0.42))) : width;
  return (
    <View className="flex-1 flex-row bg-app">
      {beside ? <NightSide /> : null}
      <FrameWidth width={room}>
        <View className={beside ? undefined : "flex-1"} style={beside ? { width: room } : undefined}>
          <Stack
            screenLayout={screenLayout}
            screenOptions={{ headerShown: false, animation: "slide_from_right" }}
          >
            <Stack.Screen name="welcome" options={{ animation: "fade" }} />
            <Stack.Screen name="login" />
            <Stack.Screen name="register" />
          </Stack>
        </View>
      </FrameWidth>
    </View>
  );
}
