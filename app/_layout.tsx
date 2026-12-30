import "@/theme/global.css";
import "@/theme/interop";
import React, { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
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
import { AppErrorScreen, screenBoundary } from "@/components/ErrorBoundary";
import { reportError, reportUncaughtErrors } from "@/services/errors";
import { hydrateStorage } from "@/services/storage";
import { loadDemoDb } from "@/services/api";
import { useAuthStore } from "@/store/authStore";

/** Expo Router shows this when the root layout itself fails. */
export { AppErrorScreen as ErrorBoundary };

reportUncaughtErrors();
SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => reportError(error, `query ${query.queryKey.slice(0, 2).join("/")}`),
  }),
  mutationCache: new MutationCache({
    onError: (error) => reportError(error, "mutation"),
  }),
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      gcTime: 5 * 60_000,
    },
  },
});

function ThemedShell() {
  const { palette, isDark } = useTheme();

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
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
        <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
        <Stack.Screen
          name="event/new"
          options={{ animation: "slide_from_bottom", gestureEnabled: false }}
        />
        <Stack.Screen
          name="story/[ownerId]"
          options={{ animation: "fade", presentation: "fullScreenModal" }}
        />
        <Stack.Screen
          name="story/new"
          options={{ animation: "slide_from_bottom" }}
        />
        <Stack.Screen
          name="media/[id]"
          options={{ animation: "fade_from_bottom" }}
        />
      </Stack>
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
      loadDemoDb();
      useAuthStore.getState().start();
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
      setReady((r) => r || true);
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
