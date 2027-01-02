import React, { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import Animated, { FadeOutUp } from "react-native-reanimated";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Icon } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Avatar, Button, IconButton } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { firstTimeFelt, useDoorTeam, useIsOnDoor, useRings } from "@/hooks/useDoor";
import { useAttendingEvents, useEventMembers, useHostedEvents, useMyMembership } from "@/hooks/useEvents";
import { useNow } from "@/hooks/useNow";
import { useNotifications } from "@/hooks/useSocial";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { arrive, duration } from "@/theme/motion";
import { useShadow } from "@/theme/ThemeProvider";
import type { AppNotification, EventMember, TipsyEvent } from "@/types/models";
import { deriveEventState, isEventHost } from "@/utils/eventState";
import { hasExtra } from "@/utils/extras";
import { knockKnock } from "@/utils/haptics";
import { RING_OPENS } from "@/utils/journey";
import { NEWS_ICONS } from "@/utils/news";
import { routeOf } from "@/utils/pings";

/** Long enough to read it twice. */
const REST_MS = 7000;
/** From before the app was opened: that waits under the bell. */
const FRESH_MS = 20_000;

const pathOf = (route: unknown) => String(route ?? "").split("?")[0];

/** What just happened, one at a time. What is open on the screen anyway isn't told again. */
function useFreshNews(path: string) {
  const { notifications, loading } = useNotifications();
  const known = useRef<Set<string> | null>(null);
  const [queue, setQueue] = useState<AppNotification[]>([]);
  const here = useRef(path);
  here.current = path;
  useEffect(() => {
    if (loading) return;
    if (!known.current) {
      known.current = new Set(notifications.map((n) => n.id));
      return;
    }
    const fresh = notifications.filter(
      (n) =>
        !known.current!.has(n.id) &&
        !n.read &&
        n.createdAt > Date.now() - FRESH_MS &&
        here.current !== "/notifications" &&
        pathOf(routeOf({ ...n.data, type: n.type })) !== here.current,
    );
    for (const n of notifications) known.current.add(n.id);
    if (fresh.length > 0) setQueue((waiting) => [...waiting, ...fresh.reverse()].slice(-3));
  }, [notifications, loading]);
  return { first: queue[0] ?? null, next: () => setQueue((waiting) => waiting.slice(1)) };
}

function Shell({ children, label }: { children: React.ReactNode; label: string }) {
  const shadow = useShadow();
  return (
    <Animated.View
      entering={arrive.drop}
      exiting={FadeOutUp.duration(duration.quick)}
      accessibilityRole="alert"
      accessibilityLabel={label}
      accessibilityLiveRegion="assertive"
      className="w-full max-w-[520px] self-center rounded-lg border border-edge bg-elevated"
      style={shadow}
    >
      {children}
    </Animated.View>
  );
}

function News({ item, onDone }: { item: AppNotification; onDone: () => void }) {
  const router = useRouter();
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const timer = setTimeout(() => done.current(), REST_MS);
    return () => clearTimeout(timer);
  }, []);
  const to = routeOf({ ...item.data, type: item.type });
  return (
    <Shell label={`${item.title}. ${item.body}`}>
      <View className="flex-row items-center">
        <AnimatedPressable
          accessibilityLabel={`${item.title}. ${item.body}`}
          accessibilityHint={copy.headsUp.opensIt}
          className="flex-1 flex-row items-center gap-3 p-3"
          pressScale={0.98}
          onPress={() => {
            onDone();
            if (to) router.push(to);
          }}
        >
          <View className="h-11 w-11 items-center justify-center rounded-sm bg-brand">
            <Icon name={NEWS_ICONS[item.type]} size={24} onPaint playOnMount />
          </View>
          <View className="flex-1">
            <AppText variant="bodySemibold" numberOfLines={2}>
              {item.title}
            </AppText>
            <AppText variant="caption" numberOfLines={2}>
              {item.body}
            </AppText>
          </View>
        </AnimatedPressable>
        <IconButton icon="close" label={copy.headsUp.hide} look="plain" iconSize={20} onPress={onDone} />
      </View>
    </Shell>
  );
}

const first = (name: string) => name.split(" ")[0]!;

/** Somebody stands on the street. Stays until someone goes, wherever in the app I am. */
function Downstairs({ event, people, isHost, onShown }: { event: TipsyEvent; people: EventMember[]; isHost: boolean; onShown: (shown: boolean) => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = useMyUserId();
  const door = useRings(event.id, true, isHost);
  const waiting = door.rings.filter((r) => r.status === "waiting" && r.userId !== userId);
  const ring = waiting[0];
  const shown = !!ring;
  useEffect(() => {
    onShown(shown);
    return () => onShown(false);
  }, [shown, onShown]);
  const [who, at] = [ring?.userId, ring?.at];
  useEffect(() => {
    if (who && at && firstTimeFelt({ userId: who, at })) knockKnock();
  }, [who, at]);
  // Before the start there is no live mode yet.
  const page = deriveEventState(event) === "live" ? "live" : "door";
  const go = useAction(
    async () => {
      if (!ring) return;
      await getApi().takeRing(event.id, ring.userId, userId!);
      router.push(`/event/${event.id}/${page}`);
    },
    { title: copy.atTheDoor.someoneWasFaster },
  );
  if (!ring) return null;
  const member = people.find((m) => m.userId === ring.userId);
  const name = first(member?.user.displayName ?? copy.atTheDoor.someone);
  const where = waiting.length > 1 ? copy.headsUp.andMore(event.title, waiting.length - 1) : event.title;
  return (
    <Animated.View
      entering={arrive.drop}
      accessibilityLiveRegion="assertive"
      className="flex-row items-center gap-3 border-b border-line-strong bg-elevated px-4 pb-2.5"
      style={{ paddingTop: insets.top + 10 }}
    >
      <AnimatedPressable
        accessibilityLabel={`${copy.atTheDoor.isDownstairs(name)}. ${where}`}
        accessibilityHint={copy.headsUp.opensIt}
        pressScale={1}
        pressOpacity={0.6}
        className="flex-1 flex-row items-center gap-3"
        onPress={() => router.push(`/event/${event.id}/${page}`)}
      >
        <Avatar uri={member?.user.avatarUrl} name={name} size="sm" />
        <View className="flex-1">
          <AppText variant="bodySemibold" numberOfLines={1}>
            {copy.atTheDoor.isDownstairs(name)}
          </AppText>
          <AppText variant="caption" numberOfLines={1}>
            {where}
          </AppText>
        </View>
      </AnimatedPressable>
      <Button title={copy.atTheDoor.illGetIt} variant="live" icon="door" size="sm" loading={go.busy} onPress={() => go.run()} />
    </Animated.View>
  );
}

/** The party of mine that is on, or about to be. Nearly always none or one. */
function usePartyAtTheDoor(): TipsyEvent | null {
  const userId = useMyUserId() ?? undefined;
  const hosted = useHostedEvents(userId).data;
  const attending = useAttendingEvents(userId).data;
  const all = useMemo(() => [...(hosted ?? []), ...(attending ?? [])], [hosted, attending]);
  const now = useNow(...all.flatMap((e) => [e.startsAt - RING_OPENS, e.endsAt]));
  return (
    all
      .filter((e) => hasExtra(e, "bell") && now >= e.startsAt - RING_OPENS && !["ended", "cancelled"].includes(deriveEventState(e, now)))
      // My own before those where I only help, and the one that began last.
      .sort((a, b) => Number(isEventHost(b, userId)) - Number(isEventHost(a, userId)) || b.startsAt - a.startsAt)[0] ?? null
  );
}

/** Live mode and the door have them already, larger. */
const hasItsOwn = (path: string, eventId: string) => path === `/event/${eventId}/live` || path === `/event/${eventId}/door`;

function DoorCall({ event, path, onShown }: { event: TipsyEvent; path: string; onShown: (shown: boolean) => void }) {
  const userId = useMyUserId();
  const isHost = isEventHost(event, userId);
  const { membership } = useMyMembership(event.id);
  const { team } = useDoorTeam(event.id, isHost || !!membership);
  const onDoor = useIsOnDoor(event, membership, team) && (isHost || !!membership?.checkedInAt);
  const { members } = useEventMembers(event.id, onDoor);
  return onDoor && !hasItsOwn(path, event.id) ? <Downstairs event={event} people={members} isHost={isHost} onShown={onShown} /> : null;
}

/**
 * Over every page: who stands downstairs. It takes a place of its own, so it
 * never lies on a page's buttons, and the page below it starts without the
 * space for the clock.
 */
export function DoorBar({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const party = usePartyAtTheDoor();
  const insets = useSafeAreaInsets();
  const [shown, setShown] = useState(false);
  // The bar says it is gone a moment later, and until then the next page would begin under the clock.
  const covered = shown && !!party && !hasItsOwn(path, party.id);
  const below = useMemo(() => (covered ? { ...insets, top: 0 } : insets), [covered, insets]);
  return (
    <>
      {party ? <DoorCall key={party.id} event={party} path={path} onShown={setShown} /> : null}
      <SafeAreaInsetsContext.Provider value={below}>{children}</SafeAreaInsetsContext.Provider>
    </>
  );
}

/**
 * News that reaches you wherever you are in the app, on a phone and in a
 * browser alike. It needs no permission: it is only there while Tipsy is open.
 */
export function HeadsUp() {
  const insets = useSafeAreaInsets();
  const { first: news, next } = useFreshNews(usePathname());
  return news ? (
    <View pointerEvents="box-none" className="absolute inset-x-3" style={{ top: insets.top + 8 }}>
      <News key={news.id} item={news} onDone={next} />
    </View>
  ) : null;
}
