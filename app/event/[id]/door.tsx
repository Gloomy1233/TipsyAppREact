import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useAwake } from "@/hooks/useAwake";
import { InfoButton } from "@/components/explain/Explain";
import { ClockBar } from "@/components/ui/ClockBar";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { Door } from "@/components/door/Door";
import { EntrySheet } from "@/components/door/EntryFields";
import { KnockDots } from "@/components/door/KnockDots";
import { RingCards } from "@/components/door/RingCards";
import { Icon } from "@/components/icons/Icon";
import { AppText, Avatar, BottomBar, Button, Header, NotAvailable, Screen, Skeleton } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { RING_OPENS, UNHEARD, useDoorTeam, useEntryInfo, useIsOnDoor, useMyRing, useRings } from "@/hooks/useDoor";
import { useEvent, useEventMembers, useMyMembership, useMyRequestFor } from "@/hooks/useEvents";
import { useNow } from "@/hooks/useNow";
import { useOnline } from "@/hooks/useOnline";
import { getApi } from "@/services/api";
import { RINGS_A_NIGHT } from "@/services/api/checks";
import { useMyUserId } from "@/store/authStore";
import { duration } from "@/theme/motion";
import { ForceTheme } from "@/theme/ThemeProvider";
import type { EntryInfo, EventMember, TipsyEvent } from "@/types/models";
import { deriveEventState, isEventHost } from "@/utils/eventState";
import { goBack } from "@/utils/goBack";

const first = (name: string) => name.split(" ")[0]!;

/** Which bell, large enough to read at arm's length under a street lamp. */
function Bell({ info, host }: { info: EntryInfo | null; host: string }) {
  return (
    <View className="gap-1">
      <AppText variant="hero" accessibilityRole="header">
        {info?.bell ? copy.atTheDoor.theBellSays(info.bell) : copy.atTheDoor.noBell(host)}
      </AppText>
      {info?.floor ? <AppText variant="heading">{info.floor}</AppText> : null}
      {info?.hint ? <AppText>{info.hint}</AppText> : null}
    </View>
  );
}

/** The guest on the street. */
function Downstairs({ event, membership, info, watched, known, members }: { event: TipsyEvent; membership: EventMember; info: EntryInfo | null; watched: boolean; known: boolean; members: EventMember[] }) {
  const { ring: asked } = useLocalSearchParams<{ ring?: string }>();
  const router = useRouter();
  const userId = useMyUserId();
  const online = useOnline();
  const { request, loading: requestLoading } = useMyRequestFor(event.id);
  const { ring, loading } = useMyRing(event.id, true);
  const now = useNow(ring ? ring.at + 60_000 : 0, ring ? ring.at + UNHEARD : 0, event.startsAt - RING_OPENS, event.endsAt);
  const host = first(event.host.displayName);
  const knock = useAction(
    () => getApi().ringDoor(event.id, userId!, { plusOnes: membership.plusOnes, knock: request?.knock ?? null }),
    { title: copy.atTheDoor.couldntKnock },
  );

  const inside = ring?.status === "in" || !!membership.checkedInAt;
  const open = now >= event.startsAt - RING_OPENS && deriveEventState(event, now) !== "ended" && event.status !== "cancelled";
  const mayKnock = open && !inside && ring?.status !== "taken" && (!ring || (ring.count < RINGS_A_NIGHT && now >= ring.at + 60_000));

  // "I'm downstairs" on the party's page was the tap. Once, and not on the way back.
  const sent = useRef(false);
  const ready = !loading && !requestLoading;
  const { run } = knock;
  useEffect(() => {
    if (!asked || sent.current || !ready || !online) return;
    sent.current = true;
    if (mayKnock) run();
  }, [asked, ready, online, mayKnock, run]);

  const comes = ring?.takenBy ? members.find((m) => m.userId === ring.takenBy)?.user ?? event.host : null;
  const unheard = ring?.status === "waiting" && now >= ring.at + UNHEARD;
  const says = !online
    ? copy.atTheDoor.noSignal
    : inside
      ? copy.atTheDoor.comeIn
      : comes
        ? copy.atTheDoor.isComing(first(comes.displayName))
        : unheard
          ? copy.atTheDoor.nobodyFeltIt
          : known && !watched
            ? copy.atTheDoor.nobodyIsWatching(host)
            : ring || knock.busy
              ? copy.atTheDoor.tellingThem(host)
              : open
                ? copy.atTheDoor.knockWhenYoureThere(host)
                : copy.atTheDoor.fromAnHourBefore;

  return (
    <>
      <Screen scroll safeTop={false} contentClassName="gap-8 pb-10 pt-2">
        <Bell info={info} host={host} />
        <View className="items-center gap-4 rounded-lg bg-sunken p-6" accessibilityLiveRegion="assertive">
          {comes && !inside ? (
            <Avatar uri={comes.avatarUrl} name={comes.displayName} size="xl" />
          ) : (
            <Door size={96} state={inside ? "open" : "closed"} sign={<Icon name="bell" size={36} onPaint />} knock={ring?.status === "waiting" && !unheard} />
          )}
          <AppText variant="heading" className="text-center">
            {says}
          </AppText>
          {ring?.status === "waiting" && ring.knock ? <KnockDots knock={ring.knock} /> : null}
        </View>
      </Screen>
      <BottomBar note={ring && !inside && ring.status === "waiting" && !mayKnock && open ? (ring.count >= RINGS_A_NIGHT ? copy.refused.thatsEnoughRinging : copy.atTheDoor.againInAMinute) : null}>
        {inside ? (
          <Button title={copy.atTheDoor.toTheParty} variant="live" size="lg" fullWidth onPress={() => router.replace(`/event/${event.id}/live`)} />
        ) : (
          <Button
            title={ring ? copy.atTheDoor.knockAgain : copy.atTheDoor.imDownstairs}
            icon="knock"
            size="lg"
            fullWidth
            disabled={!mayKnock || !online}
            loading={knock.busy}
            onPress={() => knock.run()}
          />
        )}
      </BottomBar>
    </>
  );
}

/** A phone on the shelf by the entrance. It stays on, and lights up when someone knocks. */
function Watching({ event, isHost, info, reload, members }: { event: TipsyEvent; isHost: boolean; info: EntryInfo | null; reload: () => void; members: EventMember[] }) {
  useAwake();
  const door = useRings(event.id, true, isHost);
  const waiting = door.rings.some((r) => r.status === "waiting");
  const [editing, setEditing] = useState(false);
  const reduced = useReducedMotion();
  const light = useSharedValue(0);
  useEffect(() => {
    light.set(!waiting ? withTiming(0) : reduced ? 0.25 : withRepeat(withTiming(0.3, { duration: duration.door }), -1, true));
  }, [waiting, reduced, light]);
  const flash = useAnimatedStyle(() => ({ opacity: light.get() }));
  return (
    <>
      <Animated.View pointerEvents="none" className="absolute inset-0 bg-live" style={flash} />
      <Screen scroll safeTop={false} className="bg-transparent" contentClassName="gap-6 pb-10 pt-2">
        <View className="items-center gap-3 py-6">
          <Door size={110} state={waiting ? "ajar" : "closed"} sign={<Icon name="bell" size={40} onPaint />} knock={waiting} />
          <AppText variant="title" className="text-center" accessibilityRole="header">
            {waiting ? copy.atTheDoor.someoneIsDownstairs : copy.atTheDoor.watchingTheDoor}
          </AppText>
          <AppText variant="caption" className="text-center">
            {copy.atTheDoor.leaveItOnAShelf}
          </AppText>
        </View>
        <RingCards eventId={event.id} members={members} door={door} />
        {isHost ? (
          <Button
            title={info ? copy.atTheDoor.howPeopleGetIn : copy.atTheDoor.sayWhichBell}
            icon="bell"
            variant="secondary"
            onPress={() => setEditing(true)}
          />
        ) : null}
      </Screen>
      {isHost ? <EntrySheet eventId={event.id} info={info} visible={editing} onClose={() => setEditing(false)} onSaved={reload} /> : null}
    </>
  );
}

function AtTheDoor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useMyUserId();
  const { membership, loading: memberLoading, error: memberError, retry: retryMember } = useMyMembership(id);
  const { event, loading, error, retry } = useEvent(id, !!membership);
  const isHost = isEventHost(event, userId);
  const inside = isHost || !!membership;
  const { team, watched, known } = useDoorTeam(id, inside);
  const onDoor = useIsOnDoor(event, membership, team);
  const { members } = useEventMembers(id, inside);
  const state = event && deriveEventState(event);
  const over = state === "ended" || state === "cancelled";
  // Still loading, or no signal: what the phone has kept stays.
  const mayRead = !event || memberLoading ? null : isHost || (!!membership && !!event.location.address);
  const { info, reload } = useEntryInfo(id, mayRead, event);
  /** Chosen for the door, but still on the street. */
  const arrived = isHost || !!membership?.checkedInAt;

  if (!event || memberLoading) {
    if (info) {
      return (
        <Screen scroll safeTop={false} contentClassName="gap-4 pt-2">
          <Bell info={info} host={copy.atTheDoor.yourHost} />
          <AppText>{copy.atTheDoor.noSignal}</AppText>
        </Screen>
      );
    }
    if (loading || memberLoading) return <View className="px-5"><Skeleton className="h-40 w-full" /></View>;
  }
  if (!event || !inside || over || (!isHost && !event.location.address)) {
    return (
      <NotAvailable
        title={over ? copy.live.thatsAWrap : copy.atTheDoor.thisDoorIsClosed}
        message={over ? copy.live.thePartyIsOver : copy.atTheDoor.onlyWithTheAddress}
        error={error ?? memberError}
        onRetry={() => {
          retry();
          retryMember();
        }}
      />
    );
  }
  return onDoor && arrived ? (
    <Watching event={event} isHost={isHost} info={info} reload={reload} members={members} />
  ) : (
    <Downstairs event={event} membership={membership!} info={info} watched={watched} known={known} members={members} />
  );
}

export default function DoorScreen() {
  return (
    <ForceTheme name="dark">
      <ClockBar style="light" />
      <View className="flex-1 bg-app">
        <Header title={copy.atTheDoor.theDoor} onBack={goBack} right={<InfoButton topic="downstairs" />} />
        <AtTheDoor />
      </View>
    </ForceTheme>
  );
}
