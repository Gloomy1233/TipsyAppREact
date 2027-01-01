import React from "react";
import { Tabs, useRouter } from "expo-router";
import { TabBar, type TabItem } from "@/components/ui";
import { useChats } from "@/hooks/useChats";
import { useNav } from "@/hooks/useFrame";
import { useRefreshOnAnswer } from "@/hooks/useEvents";
import { screenBoundary } from "@/components/ErrorBoundary";
import { copy } from "@/copy";

type NavigatorProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

function TipsyTabBar({ state, navigation }: NavigatorProps) {
  const router = useRouter();
  const { totalUnread } = useChats();
  const nav = useNav();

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

  const items: TabItem[] = [
    { name: "home", label: copy.tabs.home, icon: "home" },
    { name: "explore", label: copy.tabs.explore, icon: "explore" },
    { name: "chats", label: copy.tabs.chats, icon: "chats", count: totalUnread },
    { name: "profile", label: copy.tabs.profile, icon: "person" },
  ];

  // A wide browser has them at its side: `SideNav`.
  if (nav.kind !== "foot") return null;

  return (
    <TabBar
      items={items}
      active={state.routes[state.index]?.name}
      onSelect={go}
      onCreate={() => router.push("/event/new")}
    />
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
