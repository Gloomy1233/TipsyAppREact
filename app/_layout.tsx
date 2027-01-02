import "@/theme/global.css";
import "@/theme/interop";
import React, { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as NavigationBar from "expo-navigation-bar";
import * as SystemUI from "expo-system-ui";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
// One file each: the packages' index would put every weight in the app.
import { Commissioner_400Regular } from "@expo-google-fonts/commissioner/400Regular";
import { Commissioner_500Medium } from "@expo-google-fonts/commissioner/500Medium";
import { Commissioner_600SemiBold } from "@expo-google-fonts/commissioner/600SemiBold";
import { SofiaSansExtraCondensed_800ExtraBold } from "@expo-google-fonts/sofia-sans-extra-condensed/800ExtraBold";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { useBrowserFonts } from "@/theme/web";
import { DoorBar, HeadsUp } from "@/components/shell/HeadsUp";
import { Page } from "@/components/shell/Page";
import { SideNav } from "@/components/shell/SideNav";
import { ToastProvider } from "@/components/ui";
import { OfflineBanner } from "@/components/OfflineBanner";
import { useWaitingYes } from "@/hooks/useKeys";
import { useWaitingCode } from "@/hooks/useWaitingCode";
import { useSendLater } from "@/hooks/useLater";
import { usePings } from "@/hooks/usePings";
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

/** Every screen has its own last resort, and in a browser its own column. */
const screenLayout = ({ children, route }: Parameters<typeof screenBoundary>[0]) =>
  screenBoundary({ route, children: <Page name={route.name}>{children}</Page> });

/** Shows nothing. Only there while someone is signed in, so nobody else's pings and answers are followed. */
function Pings() {
  usePings();
  useWaitingYes();
  useWaitingCode();
  useSendLater();
  return null;
}

function ThemedShell() {
  const { palette, isDark, lookChosen } = useTheme();
  const signedIn = useAuthStore((s) => !!s.userId);
  const signedOut = useAuthStore((s) => s.userId === null);
  const profileMissing = useAuthStore((s) => s.profileMissing);
  const router = useRouter();
  const wasIn = useRef(false);

  // Pages about a code stay open without an account, so signing out has to close them:
  // the next person would find the last one's code there, and not Welcome.
  useEffect(() => {
    if (signedIn) wasIn.current = true;
    if (!signedOut || !wasIn.current) return;
    wasIn.current = false;
    router.dismissTo("/");
  }, [signedIn, signedOut, router]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palette.app).catch(() => {});
  }, [palette.app]);
  // Back, home and recents on phones that still have them lie over the page.
  useEffect(() => {
    if (Platform.OS === "android") NavigationBar.setStyle(isDark ? "dark" : "light");
  }, [isDark]);

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} animated />
      <OfflineBanner>
        <DoorBar>
          <View className="flex-1 flex-row">
            {signedIn && !profileMissing && lookChosen ? <SideNav /> : null}
            <View className="min-w-0 flex-1">
              <Stack
                screenLayout={screenLayout}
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
                {/* On purpose: a code can reach someone without an account. They sign up from there. */}
                <Stack.Screen name="invite/index" />
                <Stack.Screen name="invite/[code]" />
                <Stack.Protected guard={!lookChosen}>
                  <Stack.Screen name="look" options={{ animation: "fade" }} />
                </Stack.Protected>
                <Stack.Protected guard={signedOut && lookChosen}>
                  <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
                </Stack.Protected>
                <Stack.Protected guard={signedIn && profileMissing && lookChosen}>
                  <Stack.Screen name="(setup)" options={{ animation: "fade" }} />
                </Stack.Protected>
                <Stack.Protected guard={signedIn && !profileMissing && lookChosen}>
                  <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
                  <Stack.Screen
                    name="event/new"
                    options={{ animation: "slide_from_bottom", gestureEnabled: false }}
                  />
                  <Stack.Screen name="event/[id]/index" />
                  <Stack.Screen name="event/[id]/album" />
                  <Stack.Screen name="event/[id]/clips" options={{ animation: "fade" }} />
                  <Stack.Screen name="event/[id]/door" />
                  <Stack.Screen name="event/[id]/edit" options={{ gestureEnabled: false }} />
                  <Stack.Screen name="event/[id]/games" />
                  <Stack.Screen name="event/[id]/meet" />
                  <Stack.Screen name="event/[id]/invites" />
                  <Stack.Screen name="event/[id]/live" />
                  <Stack.Screen name="event/[id]/neighbours" />
                  <Stack.Screen name="event/[id]/notes" />
                  <Stack.Screen name="event/[id]/requests" />
                  <Stack.Screen name="event/[id]/sign" options={{ animation: "fade" }} />
                  <Stack.Screen name="event/[id]/slip-out" options={{ animation: "fade" }} />
                  <Stack.Screen name="blocked" />
                  <Stack.Screen name="clips" options={{ animation: "slide_from_bottom" }} />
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
                  <Stack.Screen name="neighbour/[token]" />
                  <Stack.Screen name="notifications" />
                  <Stack.Screen name="requests" />
                  <Stack.Screen name="search" />
                  <Stack.Screen name="guide" />
                  <Stack.Screen name="settings" />
                </Stack.Protected>
                {/* Every component on one page. Not in a release build. */}
                <Stack.Protected guard={__DEV__}>
                  <Stack.Screen name="gallery" options={{ animation: "none" }} />
                </Stack.Protected>
              </Stack>
            </View>
          </View>
        </DoorBar>
      </OfflineBanner>
      {signedIn && !profileMissing ? <Pings /> : null}
      {signedIn && !profileMissing && lookChosen ? <HeadsUp /> : null}
    </>
  );
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    Commissioner_400Regular,
    Commissioner_500Medium,
    Commissioner_600SemiBold,
    SofiaSansExtraCondensed_800ExtraBold,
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

  const [browserFontsLoaded, browserFontError] = useBrowserFonts();
  const fontsReady = (fontsLoaded || Boolean(fontError)) && (browserFontsLoaded || Boolean(browserFontError));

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
