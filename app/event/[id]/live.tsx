import React, { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ClockBar } from "@/components/ui/ClockBar";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PartyPhoto } from "@/components/events/PartyPhoto";
import { RingCards } from "@/components/door/RingCards";
import { Icon } from "@/components/icons/Icon";
import { AnnounceSheet, PollSheet } from "@/components/live/HostSheets";
import { EndingPanel, songsLeftText } from "@/components/live/EndingPanel";
import { LiveReactions } from "@/components/live/LiveReactions";
import { TonightFeed } from "@/components/live/TonightFeed";
import { WhoIsHere } from "@/components/live/WhoIsHere";
import { NeighbourCard } from "@/components/neighbours/NeighbourCard";
import { MediaGrid } from "@/components/media/MediaGrid";
import { UploadTray } from "@/components/media/UploadTray";
import {
  AppText,
  Badge,
  BottomBar,
  Button,
  EmptyState,
  IconButton,
  LoadError,
  NotAvailable,
  PageTabs,
  Skeleton,
  Waiting,
  useToast,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useDoorTeam, useIsOnDoor, useRings } from "@/hooks/useDoor";
import { useEnding } from "@/hooks/useEnding";
import { useEvent, useEventMembers, useMyMembership } from "@/hooks/useEvents";
import { captureWithCamera, pickFromLibrary } from "@/hooks/useMediaPicker";
import { useNow } from "@/hooks/useNow";
import { useEventMedia } from "@/hooks/useSocial";
import { useUploads } from "@/hooks/useUploads";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { arrive, leave, duration, ease } from "@/theme/motion";
import { photoShade } from "@/theme/palette";
import { ForceTheme, useNightTheme, useTheme } from "@/theme/ThemeProvider";
import { deriveEventState, isEventHost } from "@/utils/eventState";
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
  const toast = useToast();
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
  const here = useMemo(() => guests.members.filter((m) => m.checkedInAt).length, [guests.members]);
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
  const checkIn = useAction(
    async () => {
      if (!userId) return;
      await getApi().checkIn(id, userId);
      toast.show("success", copy.live.youreIn, copy.live.friendsCanSeeYouve);
    },
    { title: copy.live.couldntCheckYouIn },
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
  return (
    <View className="flex-1 bg-app">
      <View style={{ minHeight: insets.top + 168 }} className="justify-end">
        <View className="absolute inset-0 overflow-hidden" onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
          {barHeight ? (
            <PartyPhoto seed={event.id} category={event.category} coverUrl={event.coverUrl} width={1000} height={barHeight} style={{ width: "100%" }} />
          ) : null}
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
            {ending ? <Badge label={songsLeftText(ending.songsLeft)} tone="warning" /> : <Badge label={copy.live.liveNow} tone="live" />}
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
        <View className="gap-1 px-5 pb-2 pt-6">
          <AppText variant="title" accessibilityRole="header" className="text-white" numberOfLines={2}>
            {event.title}
          </AppText>
          <AppText variant="captionMedium" className="text-white">
            {copy.live.hereOnTheList(guests.loading ? null : here, event.counts.approved)}
          </AppText>
        </View>
      </View>

      {/* However much there is to answer, the night below keeps its room. Who stands outside comes first. */}
      <ScrollView className="shrink grow-0" contentContainerClassName="px-5" showsVerticalScrollIndicator={false}>
        {atTheDoor ? (
          <View className="my-1.5">
            <RingCards eventId={event.id} members={guests.members} door={door} />
          </View>
        ) : null}
        {isHost ? <NeighbourCard eventId={event.id} /> : null}
        {membership && !membership.checkedInAt ? (
          <Animated.View
            entering={arrive.rise}
            exiting={leave.pop}
            className="my-1.5 flex-row items-center gap-3 rounded-lg bg-brand py-2.5 pl-4 pr-2.5"
          >
            <Icon name="place" size={26} onPaint />
            <AppText variant="bodySemibold" className="flex-1 text-on-paint">
              {copy.live.arrivedLetYourFriends}
            </AppText>
            <Button
              title={copy.live.checkIn}
              size="sm"
              haptic="success"
              loading={checkIn.busy}
              onPress={() => checkIn.run()}
            />
          </Animated.View>
        ) : null}
      </ScrollView>

      <Animated.View layout={LinearTransition.duration(duration.room).easing(ease.inOut)} className="min-h-[36%] flex-1">
        <PageTabs
          className="mb-3 rounded-t-xl bg-surface"
          value={tab}
          onChange={setTab}
          options={[
            { value: "tonight", label: copy.live.tonight, icon: "live" },
            { value: "wall", label: photos > 0 ? copy.live.wall(photos) : copy.live.wallEmpty, icon: "photo" },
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
            eventId={event.id}
            isHost={isHost}
            onAnnounce={() => setSheet("announce")}
            onPoll={() => setSheet("poll")}
            ending={<EndingPanel event={event} ending={ending} isHost={isHost} checkedIn={!!membership?.checkedInAt} />}
            isEnding={!!ending}
          />
        ) : tab === "people" ? (
          <WhoIsHere guests={guests} />
        ) : (
          <MediaGrid
            media={wall.media}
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
      </Animated.View>

      <BottomBar className="flex-col items-stretch gap-2">
        <LiveReactions eventId={event.id} />
        <View className="flex-row items-center gap-3">
          <IconButton icon="addPhoto" label={copy.live.addFromYourGallery} onPress={() => share.run("library")} />
          <Button
            title={copy.live.takeAPhoto}
            icon="camera"
            className="flex-1"
            onPress={() => share.run("camera")}
          />
        </View>
      </BottomBar>

      <AnnounceSheet eventId={event.id} visible={sheet === "announce"} onClose={() => setSheet(null)} />
      <PollSheet eventId={event.id} visible={sheet === "poll"} onClose={() => setSheet(null)} />
    </View>
  );
}
