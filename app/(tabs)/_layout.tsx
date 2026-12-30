import React from "react";
import { Platform, View } from "react-native";
import { Tabs, useRouter } from "expo-router";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Compass,
  Home,
  MessageCircle,
  Plus,
  User,
} from "lucide-react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { useChats } from "@/hooks/useChats";
import { useRefreshOnAnswer } from "@/hooks/useEvents";
import { AnimatedPressable, AppText } from "@/components/ui";
import { screenBoundary } from "@/components/ErrorBoundary";

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

function TabButton({
  focused,
  icon,
  label,
  onPress,
  badge,
}: {
  focused: boolean;
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  badge?: number;
}) {
  return (
    <AnimatedPressable
      onPress={onPress}
      pressScale={0.9}
      className="flex-1 items-center justify-center gap-1 py-2"
    >
      <View className="relative">
        {icon}
        {badge != null && badge > 0 && (
          <View className="absolute -right-2.5 -top-1.5 h-4 min-w-4 items-center justify-center rounded-full bg-live px-1">
            <AppText variant="micro" className="text-white font-sans-semibold">
              {badge > 9 ? "9+" : badge}
            </AppText>
          </View>
        )}
      </View>
      <AppText
        variant="micro"
        className={focused ? "text-ink font-sans-semibold" : "text-ink-faint"}
      >
        {label}
      </AppText>
    </AnimatedPressable>
  );
}

function TipsyTabBar({ state, navigation }: TabBarProps) {
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { totalUnread } = useChats();

  const go = (name: string) => {
    const event = navigation.emit({
      type: "tabPress",
      target: state.routes.find((r) => r.name === name)?.key ?? "",
      canPreventDefault: true,
    });
    if (!event.defaultPrevented) {
      navigation.navigate(name);
    }
  };

  const active = state.routes[state.index]?.name;
  const iconColor = (name: string) =>
    active === name ? palette.brand : palette.inkFaint;

  return (
    <View
      className="absolute inset-x-0 bottom-0 border-t border-line"
      style={{ paddingBottom: insets.bottom }}
    >
      <BlurView
        intensity={isDark ? 40 : 60}
        tint={isDark ? "dark" : "light"}
        className="absolute inset-0"
      />
      <View
        className="absolute inset-0"
        style={{ backgroundColor: palette.tabBar, opacity: Platform.OS === "android" ? 1 : 0.82 }}
      />
      <View className="flex-row items-center px-2">
        <TabButton
          focused={active === "home"}
          label="Home"
          icon={<Home size={22} color={iconColor("home")} />}
          onPress={() => go("home")}
        />
        <TabButton
          focused={active === "explore"}
          label="Explore"
          icon={<Compass size={22} color={iconColor("explore")} />}
          onPress={() => go("explore")}
        />

        {/* Center create button */}
        <AnimatedPressable
          onPress={() => router.push("/event/new")}
          haptic="medium"
          pressScale={0.88}
          className="mx-2 -mt-6"
        >
          <LinearGradient
            colors={palette.gradientBrand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              alignItems: "center",
              justifyContent: "center",
              shadowColor: palette.brand,
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.45,
              shadowRadius: 12,
              elevation: 8,
            }}
          >
            <Plus size={26} color="#FFFFFF" strokeWidth={2.5} />
          </LinearGradient>
        </AnimatedPressable>

        <TabButton
          focused={active === "chats"}
          label="Chats"
          icon={<MessageCircle size={22} color={iconColor("chats")} />}
          onPress={() => go("chats")}
          badge={totalUnread}
        />
        <TabButton
          focused={active === "profile"}
          label="Profile"
          icon={<User size={22} color={iconColor("profile")} />}
          onPress={() => go("profile")}
        />
      </View>
    </View>
  );
}

export default function TabsLayout() {
  useRefreshOnAnswer();
  return (
    <Tabs
      screenLayout={screenBoundary}
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TipsyTabBar {...props} />}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="chats" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
