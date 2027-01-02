import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { Link, usePathname, useRouter, type Href } from "expo-router";
import { Icon, type IconName } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Avatar, Button, CountBadge, IconButton } from "@/components/ui";
import { copy } from "@/copy";
import { useChats } from "@/hooks/useChats";
import { useNav } from "@/hooks/useFrame";
import { useNotifications } from "@/hooks/useSocial";
import { useMyProfile } from "@/store/authStore";
import { useTheme } from "@/theme/ThemeProvider";
import { cn } from "@/utils/cn";
import { standsAlone } from "./Page";

interface Place {
  href: Href;
  label: string;
  icon: IconName;
  count?: number;
  /** The pages that belong to it. */
  here: RegExp;
}

/** The places to be, at the side of a browser window. A narrow one shows them as on the phone, icon over name. */
export function SideNav() {
  const { kind, width } = useNav();
  const path = usePathname();
  if (kind === "foot" || standsAlone(path)) return null;
  return <Side wide={kind === "side"} width={width} path={path} />;
}

function Side({ wide, width, path }: { wide: boolean; width: number; path: string }) {
  const router = useRouter();
  const me = useMyProfile();
  const { totalUnread } = useChats();
  const { unreadCount } = useNotifications();

  const places: Place[] = [
    { href: "/home", label: copy.tabs.home, icon: "home", here: /^\/home/ },
    { href: "/explore", label: copy.tabs.explore, icon: "explore", here: /^\/(explore|search)/ },
    { href: "/chats", label: copy.tabs.chats, icon: "chats", count: totalUnread, here: /^\/chat/ },
    { href: "/notifications", label: copy.home.notifications, icon: "bell", count: unreadCount, here: /^\/notifications/ },
    { href: "/profile", label: copy.tabs.profile, icon: "person", here: /^\/(profile|edit-profile|friends|requests|dashboard)/ },
  ];
  const host = () => router.push("/event/new");

  return (
    <View
      role="navigation"
      className={cn("border-r border-line bg-elevated py-5", wide ? "px-4" : "items-center px-1")}
      style={{ width }}
    >
      <Link href="/home" dismissTo asChild>
        <AnimatedPressable accessibilityLabel={copy.welcome.tipsy} className={cn("flex-row items-center gap-3", wide ? "mb-6 px-2" : "mb-5")}>
          <Image source={require("../../../assets/icon.png")} style={{ width: 44, height: 44, borderRadius: 13 }} />
          {wide ? <AppText variant="title">{copy.welcome.tipsy}</AppText> : null}
        </AnimatedPressable>
      </Link>
      {wide ? (
        <Button title={copy.common.hostAParty} icon="plus" className="mb-5" onPress={host} />
      ) : (
        <View className="mb-4 items-center gap-1">
          <IconButton icon="plus" label={copy.common.hostAParty} look="paint" size={52} onPress={host} />
          <AppText variant="micro" className="text-ink-dim" aria-hidden>
            {copy.tabs.host}
          </AppText>
        </View>
      )}
      <View className={wide ? "gap-1" : "w-full gap-2"}>
        {places.map((place) => (
          <Item key={place.label} {...place} wide={wide} active={place.here.test(path)} />
        ))}
      </View>
      <View className="flex-1" />
      <View className={cn("items-center gap-2", wide && "flex-row")}>
        {wide && me ? (
          <Link href="/profile" dismissTo asChild>
            <AnimatedPressable accessibilityLabel={copy.tabs.profile} className="min-w-0 flex-1 flex-row items-center gap-3 rounded-full p-1">
            <Avatar uri={me.avatarUrl} name={me.displayName} size="sm" />
            <View className="min-w-0 flex-1">
              <AppText variant="captionMedium" className="text-ink" numberOfLines={1}>
                {me.displayName}
              </AppText>
              <AppText variant="micro" numberOfLines={1}>
                @{me.handle}
              </AppText>
            </View>
            </AnimatedPressable>
          </Link>
        ) : null}
        <IconButton icon="settings" label={copy.settings.settings} look="plain" onPress={() => router.navigate("/settings")} />
      </View>
    </View>
  );
}

function Item({ href, label, icon, count = 0, wide, active }: Place & { wide: boolean; active: boolean }) {
  const { palette } = useTheme();
  return (
    <Link href={href} dismissTo asChild>
      <AnimatedPressable
        accessibilityRole="link"
        accessibilityLabel={count > 0 ? copy.tabBar.unread(label, count) : label}
        aria-current={active ? "page" : undefined}
        pressScale={0.96}
        className={cn(
          "items-center",
          wide ? "min-h-[48px] flex-row gap-3.5 rounded-full px-4" : "gap-1",
          wide && active && "bg-brand-soft",
        )}
      >
        <View
          className={cn("items-center justify-center", !wide && "h-9 w-[60px] rounded-full", !wide && active && "bg-brand-soft")}
        >
          <Icon name={icon} size={24} active={active} color={active ? undefined : palette.inkDim} />
          {wide ? null : <CountBadge count={count} className="absolute -top-0.5 right-1 border-2 border-elevated" />}
        </View>
        <AppText
          variant={wide ? "bodyMedium" : "micro"}
          numberOfLines={1}
          className={cn(wide && "flex-1", active ? "font-sans-semibold text-ink" : "text-ink-dim")}
        >
          {label}
        </AppText>
        {wide ? <CountBadge count={count} /> : null}
      </AnimatedPressable>
    </Link>
  );
}
