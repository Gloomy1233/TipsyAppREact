import React, { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ClockBar } from "@/components/ui/ClockBar";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import { RingCards } from "@/components/door/RingCards";
import { Arrivals, CheckInCard } from "@/components/live/Arrivals";
import { PartyLights } from "@/components/live/PartyLights";
import { AnnounceSheet, PollSheet } from "@/components/live/HostSheets";
import { EndingPanel, songsLeftText } from "@/components/live/EndingPanel";
import { LiveReactions } from "@/components/live/LiveReactions";
import { TonightFeed } from "@/components/live/TonightFeed";
import { WhoIsHere } from "@/components/live/WhoIsHere";
import { NeighbourCard } from "@/components/neighbours/NeighbourCard";
import { MediaGrid, PlayAll } from "@/components/media/MediaGrid";
import { UploadTray } from "@/components/media/UploadTray";
import {
  AppText,
  Badge,
  BottomBar,
  Burst,
  Button,
  EmptyState,
  IconButton,
  LoadError,
  NotAvailable,
  PageTabs,
  Skeleton,
  Waiting,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useGrew } from "@/hooks/useGrew";
import { useDoorTeam, useIsOnDoor, useRings } from "@/hooks/useDoor";
import { useEnding } from "@/hooks/useEnding";
import { useEvent, useEventMembers, useMyMembership } from "@/hooks/useEvents";
import { captureWithCamera, pickFromLibrary } from "@/hooks/useMediaPicker";
import { useNow } from "@/hooks/useNow";
import { useEventMedia } from "@/hooks/useSocial";
import { useUploads } from "@/hooks/useUploads";
import { useMyUserId } from "@/store/authStore";
import { duration } from "@/theme/motion";
import { photoShade } from "@/theme/palette";
import { ForceTheme, useNightTheme, useTheme } from "@/theme/ThemeProvider";
import { deriveEventState, isEventHost } from "@/utils/eventState";
import { hasExtra } from "@/utils/extras";
import { shortTime } from "@/utils/datetime";
import { goBack } from "@/utils/goBack";
import { copy } from "@/copy";

type LiveTab = "tonight" | "wall" | "people";

/** Dark, as the room is, unless somebody has asked for day. */
export default function LiveEventMode() {
  return (
    <ForceTheme name={useNightTheme()}>
      <ClockBar style="light" />
      <LiveMode />
    </ForceTheme>
  );
}

function LiveMode() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const userId = useMyUserId();

  const { membership, loading: memberLoading, error: memberError, retry: retryMember } = useMyMembership(id);
  const { event, loading, error, retry } = useEvent(id, !!membership);
  const now = useNow(event?.startsAt ?? 0, event?.endsAt ?? 0);
  const state = event && deriveEventState(event, now);
  const isHost = isEventHost(event, userId);
  // Everything below is refused to outsiders, and a refused listener is lost:
  // start them only once I'm in.
  const inside = (!!membership || isHost) && state === "live";
  const guests = useEventMembers(id, inside);
  const wall = useEventMedia(id, inside);
  const { team } = useDoorTeam(id, inside);
  const onDoor = useIsOnDoor(event, membership, team) && inside && (isHost || !!membership?.checkedInAt);
  const door = useRings(id, onDoor, isHost);
  // Goes up when I say "I'm here", and not for having said so before.
  const arrived = useGrew(membership ? Number(!!membership.checkedInAt) : undefined);
  const atTheDoor = onDoor && (door.rings.some((r) => r.status !== "in") || door.alerts.length > 0);
  const ending = useEnding(id, inside);
  // The end begins where everybody sees it.
  const isEnding = !!ending;
  useEffect(() => {
    if (isEnding) setTab("tonight");
  }, [isEnding]);
  // The night was closed while this was open: what is left of it is the album.
  const wasInside = useRef(false);
  if (inside) wasInside.current = true;
  const sung = state === "ended" && wasInside.current;
  useEffect(() => {
    if (sung) router.replace(`/event/${id}/album`);
  }, [sung, router, id]);

  const [tab, setTab] = useState<LiveTab>("tonight");
  const [sheet, setSheet] = useState<"announce" | "poll" | null>(null);
  const { uploads, add, retry: retryUpload, remove } = useUploads(id, () => setTab("wall"));
  const here = useMemo(() => guests.members.filter((m) => m.checkedInAt && m.role === "guest").length, [guests.members]);
  const [barHeight, setBarHeight] = useState(0);

  const share = useAction(
    async (source: "camera" | "library") => {
      const picked =
        source === "camera"
          ? await captureWithCamera({ allowVideo: true })
          : await pickFromLibrary({ allowVideo: true });
      if (picked) add(picked);
    },
    { title: copy.common.couldntOpenThat },
  );

  if ((loading || memberLoading) && !event) {
    return (
      <Waiting label={copy.live.loadingTheParty} className="px-5">
        <Skeleton className="w-full rounded-xl" style={{ height: 144, marginTop: insets.top + 68 }} />
        <Skeleton className="mt-4 h-12 w-full" />
      </Waiting>
    );
  }
  if (!event || (!inside && !memberLoading)) {
    const [title, message] = !event
      ? [copy.live.thisPartyIsntHere, copy.live.itWasRemovedOr]
      : state === "ended"
        ? [copy.live.thatsAWrap, copy.live.thePartyIsOver]
        : state === "cancelled"
          ? [copy.live.thisOnesOff, copy.live.theHostCalledOff]
          : state !== "live"
            ? [copy.live.notYet, copy.live.liveModeOpensWhen]
            : [copy.live.guestsOnly, copy.live.liveModeIsFor];
    return (
      <NotAvailable
        title={title}
        message={message}
        error={error ?? memberError}
        onRetry={() => {
          retry();
          retryMember();
        }}
      />
    );
  }

  const photos = Math.max(event.counts.media, wall.media.length);
  const hasWall = hasExtra(event, "wall");
  const guest = membership?.role === "guest" ? membership : null;
  /** Who stands outside comes first, then whether I have arrived. It scrolls with the page, whichever part is open. */
  const top = isHost || atTheDoor || (guest && !guest.checkedInAt) ? (
    <View className="gap-3">
      {atTheDoor ? <RingCards eventId={event.id} members={guests.members} door={door} /> : null}
      {isHost ? <NeighbourCard eventId={event.id} /> : null}
      {guest && !guest.checkedInAt ? <CheckInCard event={event} /> : null}
      {isHost ? <Arrivals event={event} guests={guests} onShow={() => setTab("people")} /> : null}
    </View>
  ) : undefined;
  return (
    <View className="flex-1 bg-app">
      <View style={{ minHeight: insets.top + 148 }} className="justify-end">
        <View className="absolute inset-0 overflow-hidden" onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
          {barHeight ? (
            <PartyPhoto seed={event.id} category={event.category} coverUrl={event.coverUrl} width={1000} height={barHeight} style={{ width: "100%" }} />
          ) : null}
          {ending ? null : <PartyLights />}
          <LinearGradient colors={[photoShade.half, photoShade.deep, palette.isDark ? palette.app : photoShade.deep]} className="absolute inset-0" />
          {ending ? (
            <Animated.View entering={FadeIn.duration(duration.door)} exiting={FadeOut.duration(duration.door)} className="absolute inset-0">
              <LinearGradient colors={[palette.paint.honey, palette.isDark ? palette.app : photoShade.deep]} style={{ flex: 1, opacity: 0.6 }} />
            </Animated.View>
          ) : null}
        </View>
        <View
          className="flex-row items-center gap-2 px-4"
          style={{ paddingTop: insets.top + 6 }}
        >
          <IconButton icon="back" label={copy.common.back} look="glass" onPress={goBack} />
          <View className="flex-1 pl-1">
            {ending ? <Badge label={songsLeftText(ending.songsLeft)} tone="warning" /> : <Badge label={copy.live.liveNow} tone="live" beat />}
          </View>
          {onDoor ? (
            <IconButton
              icon="door"
              label={copy.atTheDoor.watchTheDoor}
              look="glass"
              onPress={() => router.push(`/event/${event.id}/door`)}
            />
          ) : null}
          <IconButton
            icon="info"
            label={copy.live.aboutThisParty}
            look="glass"
            onPress={() => router.dismissTo(`/event/${event.id}`)}
          />
        </View>
        {/* I just said "I'm here". */}
        {arrived ? <Burst play={arrived} radius={190} /> : null}
        <View className="gap-1 px-5 pb-3 pt-4">
          <AppText variant="title" accessibilityRole="header" className="text-white" numberOfLines={2}>
            {event.title}
          </AppText>
          <AppText variant="captionMedium" className="text-white">
            {guest?.checkedInAt
              ? copy.live.checkedInSince(shortTime(guest.checkedInAt), here)
              : copy.live.hereOnTheList(guests.loading ? null : here, Math.max(0, event.counts.approved - 1))}
          </AppText>
        </View>
      </View>

      <View className="flex-1">
        <PageTabs
          className="mb-3 rounded-t-xl bg-surface"
          value={tab}
          onChange={setTab}
          options={[
            { value: "tonight", label: copy.live.tonight, icon: "live" },
            ...(hasWall ? [{ value: "wall" as const, label: photos > 0 ? copy.live.wall(photos) : copy.live.wallEmpty, icon: "photo" as const }] : []),
            { value: "people", label: copy.common.people, icon: "people" },
          ]}
        />
        {uploads.length > 0 ? (
          <View className="px-5 pb-3">
            <UploadTray uploads={uploads} onRetry={retryUpload} onRemove={remove} />
          </View>
        ) : null}

        {tab === "tonight" ? (
          <TonightFeed
            top={top}
            event={event}
            isHost={isHost}
            onAnnounce={() => setSheet("announce")}
            onPoll={() => setSheet("poll")}
            ending={<EndingPanel event={event} ending={ending} isHost={isHost} checkedIn={!!membership?.checkedInAt} />}
            isEnding={!!ending}
            meets={hasExtra(event, "meet") && (isHost || membership?.checkedInAt) ? (userId ?? null) : null}
          />
        ) : tab === "people" ? (
          <WhoIsHere guests={guests} top={top} />
        ) : (
          <MediaGrid
            media={wall.media}
            header={
              <View className="gap-3">
                {top}
                <PlayAll eventId={event.id} count={wall.media.length} />
              </View>
            }
            onEndReached={wall.loadMore}
            paddingBottom={24}
            empty={
              wall.error ? (
                <LoadError error={wall.error} onRetry={wall.retry} />
              ) : wall.loading ? (
                <Skeleton className="h-52 w-full rounded-md" />
              ) : (
                <EmptyState
                  icon="camera"
                  title={copy.live.nothingOnTheWall}
                  message={copy.live.catchTheFirstMoment}
                />
              )
            }
          />
        )}
      </View>

      <BottomBar className="flex-col items-stretch gap-2">
        <LiveReactions eventId={event.id} />
        {hasWall ? (
          <View className="flex-row items-center gap-2.5">
            <Button title={copy.live.takeAPhoto} icon="camera" className="flex-[3] px-3" onPress={() => share.run("camera")} />
            <Button title={copy.live.gallery} accessibilityLabel={copy.live.addFromYourGallery} icon="addPhoto" variant="secondary" className="flex-[2] px-3" onPress={() => share.run("library")} />
          </View>
        ) : null}
      </BottomBar>

      <AnnounceSheet eventId={event.id} visible={sheet === "announce"} onClose={() => setSheet(null)} />
      <PollSheet eventId={event.id} visible={sheet === "poll"} onClose={() => setSheet(null)} />
    </View>
  );
}
