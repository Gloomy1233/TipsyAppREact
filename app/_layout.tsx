import "@/theme/global.css";
import "@/theme/interop";
import React, { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import {
  Unbounded_500Medium,
  Unbounded_600SemiBold,
  Unbounded_700Bold,
} from "@expo-google-fonts/unbounded";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { ToastProvider } from "@/components/ui";
import { OfflineBanner } from "@/components/OfflineBanner";
import { AppErrorScreen, screenBoundary } from "@/components/ErrorBoundary";
import { reportError, reportUncaughtErrors } from "@/services/errors";
import { queryClient, watchAppAndConnection } from "@/services/queryClient";
import { hydrateStorage } from "@/services/storage";
import { useAuthStore } from "@/store/authStore";
import { useDiscoveryStore } from "@/store/discoveryStore";
import { useLocationStore } from "@/store/locationStore";

/** Expo Router shows this when the root layout itself fails. */
export { AppErrorScreen as ErrorBoundary };

reportUncaughtErrors();
SplashScreen.preventAutoHideAsync().catch(() => {});

function ThemedShell() {
  const { palette, isDark } = useTheme();
  const signedIn = useAuthStore((s) => !!s.userId);
  const signedOut = useAuthStore((s) => s.userId === null);
  const settledIn = useAuthStore((s) => s.onboarded && !s.profileMissing);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palette.app).catch(() => {});
  }, [palette.app]);

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} animated />
      <Stack
        screenLayout={screenBoundary}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.app },
          animation: "slide_from_right",
        }}
      >
        {/* A screen whose guard turns false closes, together with its history,
            and `index` decides where to go. New routes must be listed here:
            one that isn't can be opened without an account. */}
        <Stack.Screen name="index" options={{ animation: "fade" }} />
        <Stack.Protected guard={signedOut}>
          <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !settledIn}>
          <Stack.Screen name="(setup)" options={{ animation: "fade" }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && settledIn}>
          <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
          <Stack.Screen
            name="event/new"
            options={{ animation: "slide_from_bottom", gestureEnabled: false }}
          />
          <Stack.Screen name="event/[id]/index" />
          <Stack.Screen name="event/[id]/album" />
          <Stack.Screen name="event/[id]/edit" options={{ gestureEnabled: false }} />
          <Stack.Screen name="event/[id]/live" />
          <Stack.Screen name="event/[id]/requests" />
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="user/[id]" />
          <Stack.Screen
            name="story/[ownerId]"
            options={{ animation: "fade", presentation: "fullScreenModal" }}
          />
          <Stack.Screen name="story/new" options={{ animation: "slide_from_bottom" }} />
          <Stack.Screen name="media/[id]" options={{ animation: "fade_from_bottom" }} />
          <Stack.Screen name="dashboard" />
          <Stack.Screen name="edit-profile" options={{ gestureEnabled: false }} />
          <Stack.Screen name="friends" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="requests" />
          <Stack.Screen name="search" />
          <Stack.Screen name="settings" />
        </Stack.Protected>
      </Stack>
      <OfflineBanner />
    </>
  );
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Unbounded_500Medium,
    Unbounded_600SemiBold,
    Unbounded_700Bold,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await Promise.race([
          hydrateStorage(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("storage timeout")), 8000),
          ),
        ]);
      } catch (e) {
        // Continue with an empty in-memory cache — app must still boot.
        reportError(e, "loading saved data");
      }
      if (cancelled) return;
      // Stores can only read what was saved from here on.
      useLocationStore.getState().load();
      useDiscoveryStore.getState().load();
      useAuthStore.getState().start();
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(watchAppAndConnection, []);

  const fontsReady = fontsLoaded || Boolean(fontError);

  useEffect(() => {
    if (ready && fontsReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready, fontsReady]);

  // Safety net: never leave the native splash up forever in Expo Go.
  useEffect(() => {
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
      setReady(true);
    }, 12_000);
    return () => clearTimeout(timer);
  }, []);

  if (!ready || !fontsReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <ToastProvider>
              <ThemedShell />
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
