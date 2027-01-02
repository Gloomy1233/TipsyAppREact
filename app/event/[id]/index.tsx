import React, { useMemo, useState } from "react";
import { Linking, View } from "react-native";
import Animated, {
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/icons/Icon";
import {
  useCancelJoinRequest,
  useEvent,
  useEventMembers,
  useMyMembership,
  useMyRequestFor,
} from "@/hooks/useEvents";
import { FrameWidth, TWO_COLUMNS, useFrame } from "@/hooks/useFrame";
import { useAction } from "@/hooks/useAction";
import { useJourney } from "@/hooks/useJourney";
import { useGuestKey } from "@/hooks/useKeys";
import { useNewYes } from "@/hooks/useNewYes";
import { useProfile } from "@/hooks/useSocial";
import { useNow } from "@/hooks/useNow";
import { useOpenEventChat } from "@/hooks/useOpenChat";
import { useMyUserId } from "@/store/authStore";
import { isDemoBackend } from "@/services/api";
import { MIN_AGE } from "@/utils/age";
import { goBack } from "@/utils/goBack";
import { duration } from "@/theme/motion";
import { useTheme } from "@/theme/ThemeProvider";
import { amenityMeta, categoryMeta, musicMeta } from "@/constants/events";
import { deriveEventState, isEventHost, placesLeft } from "@/utils/eventState";
import { eventHours, dayLabel, zoneNote } from "@/utils/datetime";
import { formatPrice } from "@/utils/format";
import { hasExtra } from "@/utils/extras";
import { MET_KEPT_MS } from "@/utils/meet";
import { NEIGHBOUR_PAGE } from "@/utils/liftNote";
import { withoutAddress } from "@/utils/night";
import { YesDoor } from "@/components/door/YesDoor";
import { OsmMap } from "@/components/maps/OsmMap";
import { Countdown } from "@/components/events/Countdown";
import { COVER_OVERLAP, EventCover, useCoverHeight } from "@/components/events/EventCover";
import { GuestHouse } from "@/components/events/GuestHouse";
import { EventStateBadge } from "@/components/events/EventStateBadge";
import { LastTime } from "@/components/events/LastTime";
import { WhoIMet } from "@/components/meet/WhoIMet";
import { hostLine } from "@/components/reviews/HostScoreCard";
import { ReviewCard } from "@/components/reviews/ReviewCard";
import { JoinSheet } from "@/components/events/JoinSheet";
import { LocationPrivacyCard } from "@/components/events/LocationPrivacyCard";
import { GuestJourney, useCheckIn } from "@/components/journey/GuestJourney";
import { HostNext } from "@/components/journey/HostNext";
import { MyJob } from "@/components/jobs/MyJob";
import { YourPeople } from "@/components/invite/YourPeople";
import { HostPingOffer } from "@/components/pings/HostPingOffer";
import { ReportSheet } from "@/components/social/ReportSheet";
import {
  AppText,
  Avatar,
  Badge,
  BottomBar,
  Button,
  Dialog,
  Fact,
  IconButton,
  ListRow,
  LongText,
  NotAvailable,
  ShowMore,
  Skeleton,
  Trait,
  Waiting,
  WallFade,
  useToast,
} from "@/components/ui";
import { copy } from "@/copy";

const VISIBILITY = {
  public: { icon: "show", label: copy.common.public },
  private: { icon: "lock", label: copy.common.private },
  inviteOnly: { icon: "mail", label: copy.party.inviteOnly },
} as const;

export default function EventDetails() {
  const { id, published } = useLocalSearchParams<{ id: string; published?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const toast = useToast();
  const userId = useMyUserId();

  const member = useMyMembership(id);
  const { membership } = member;
  const { event: found, loading, error, retry } = useEvent(id, !!membership);
  const guest = useGuestKey(found, membership);
  // Not before the key has turned, and not after it went back.
  const shut = guest?.stage === "turning" || guest?.stage === "back";
  const event = found && shut ? withoutAddress(found) : found;
  const mine = useMyRequestFor(id);
  const { request: myRequest } = mine;
  const cancelRequest = useCancelJoinRequest(id ?? "");
  const openChat = useOpenEventChat();

  const [showJoinSheet, setShowJoinSheet] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [reporting, setReporting] = useState(false);

  // Turns "live" and "over" by itself while the page is open.
  const now = useNow(event?.startsAt ?? 0, event?.endsAt ?? 0);
  const state = event ? deriveEventState(event, now) : "upcoming";
  const isHost = isEventHost(event, userId);
  const isInside = isHost || !!membership;
  const isPending = myRequest?.status === "pending";
  const journey = useJourney(isHost ? null : event, myRequest, membership);
  const checkIn = useCheckIn(id);
  const { members } = useEventMembers(id, isInside);
  const { profile: hostProfile } = useProfile(event && !isHost ? event.hostId : undefined);
  const hostScore = hostProfile?.hostScore;
  // Not over the sheet, and not for a party there is nothing left of.
  const yes = useNewYes(
    myRequest,
    !!event && !!membership && !isHost && !showJoinSheet && state !== "ended" && state !== "cancelled",
  );

  const checkedInCount = useMemo(
    () => members.filter((m) => m.checkedInAt).length,
    [members],
  );

  const withdraw = useAction(
    async () => {
      await cancelRequest.mutateAsync();
      setConfirmWithdraw(false);
      toast.show("info", copy.party.requestCancelled);
    },
    { title: copy.party.couldntCancelIt },
  );
  const playlist = useAction((url: string) => Linking.openURL(url), { title: copy.party.couldntOpenThePlaylist });

  // A wide window has room for what matters most beside the rest: when, where, and the way in.
  const frame = useFrame();
  const two = frame.width >= TWO_COLUMNS;
  const room = Math.min(frame.width - 64, 1160);
  const { height: coverHeight, onRatio } = useCoverHeight(event, two ? room : undefined);

  const scroller = useAnimatedRef<Animated.ScrollView>();
  const [addressAt, setAddressAt] = useState(0);
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scrolled.set(e.contentOffset.y));
  // The name takes its place in the bar as it leaves the page.
  const [nameEnd, setNameEnd] = useState(coverHeight + 120);
  const barStyle = useAnimatedStyle(() => ({
    opacity: withTiming(scrolled.get() > coverHeight - COVER_OVERLAP - insets.top - 60 ? 1 : 0, { duration: duration.press }),
  }));
  const nameStyle = useAnimatedStyle(() => ({
    opacity: withTiming(scrolled.get() > nameEnd ? 1 : 0, { duration: duration.quick }),
  }));

  if (loading && !event) {
    return (
      <Waiting label={copy.live.loadingTheParty}>
        <Skeleton className="w-full rounded-none" style={{ height: coverHeight }} />
        <View className="px-5">
          <Skeleton className="mt-6 h-10 w-3/4" />
          <Skeleton className="mt-3 h-5 w-1/2" />
          <Skeleton className="mt-8 h-14 w-full" />
        </View>
      </Waiting>
    );
  }
  if (!event) {
    return (
      <NotAvailable
        title={copy.party.thisPartyIsntHere}
        message={copy.party.itWasRemovedOr}
        error={error}
        onRetry={retry}
      />
    );
  }

  /** Without a signal nobody can say whether I'm on the list. */
  const unknown = !isHost && !membership && !myRequest && (member.error ?? mine.error);
  const askAgain = () => {
    member.retry();
    mine.retry();
  };

  const left = placesLeft(event);
  const zone = zoneNote(event.startsAt, event.timezone);
  const guests = isInside
    ? members.map((m) => ({ key: m.id, ...m.user }))
    : event.guestPreview.map((g, i) => ({ key: String(i), ...g }));

  const cat = categoryMeta(event.category);
  const hostName = event.host.displayName.split(" ")[0]!;

  const primaryAction = () => {
    if (event.hostId === userId && (state === "ended" || state === "cancelled")) {
      return (
        <View className="flex-1 flex-row gap-2.5">
          <Button
            title={state === "ended" ? copy.party.hostItAgain : copy.party.setANewDate}
            icon="again"
            className="flex-1"
            onPress={() => router.push(`/event/new?from=${event.id}`)}
          />
          <IconButton
            icon="people"
            label={copy.party.requestsAndGuests}
            onPress={() => router.push(`/event/${event.id}/requests`)}
          />
        </View>
      );
    }
    if (isHost) {
      // Nobody to answer and nobody to look at: an empty list isn't what comes next.
      const nobody = state === "upcoming" && event.counts.pending === 0 && event.counts.approved <= 1;
      return (
        <View className="flex-1 flex-row gap-2.5">
          {nobody ? (
            <Button title={copy.namedKeys.invite} icon="send" className="flex-1 px-3" onPress={() => router.push(`/event/${event.id}/invites`)} />
          ) : (
            <Button
              title={event.counts.pending > 0 ? (state === "live" ? copy.party.answerShort : copy.party.answer)(event.counts.pending) : copy.party.guestList}
              className="flex-1 px-3"
              variant={state === "live" ? "secondary" : "primary"}
              onPress={() => router.push(`/event/${event.id}/requests`)}
              icon={event.counts.pending > 0 ? "addPerson" : "people"}
            />
          )}
          {state === "live" ? (
            <Button
              title={copy.party.liveMode}
              variant="live"
              className="flex-1"
              icon="live"
              onPress={() => router.push(`/event/${event.id}/live`)}
            />
          ) : state === "ended" || state === "cancelled" ? null : (
            <IconButton
              icon="edit"
              label={copy.party.editTheParty}
              onPress={() => router.push(`/event/${event.id}/edit`)}
            />
          )}
        </View>
      );
    }
    if (state === "ended" && isInside && event.counts.media > 0) {
      return <Button title={copy.party.seeThePhotos} icon="photo" className="flex-1" onPress={() => router.push(`/event/${event.id}/album`)} />;
    }
    if (state === "cancelled" || state === "ended") {
      // Words, not a button: there is nothing to tap.
      return (
        <AppText variant="bodySemibold" className="flex-1 py-3 text-center">
          {state === "cancelled" ? copy.party.eventCancelled : copy.party.eventEnded}
        </AppText>
      );
    }
    if (membership) {
      const live = state === "live";
      const bell = hasExtra(event, "bell");
      const { stage } = journey;
      const toLive = () => router.push(`/event/${event.id}/live`);
      const chat = (
        <IconButton icon="chats" label={copy.common.partyChat} loading={openChat.busy} onPress={() => openChat.run(event.id)} />
      );
      // What comes next on the way is the button. Live mode stays beside it once the night has begun.
      const main =
        stage === "confirm" ? (
          <Button
            title={copy.journey.answerNow}
            icon="key"
            className="flex-1"
            onPress={() => scroller.current?.scrollTo({ y: Math.max(0, addressAt - insets.top - 72), animated: true })}
          />
        ) : stage === "near" && bell ? (
          <Button title={copy.atTheDoor.imDownstairs} icon="bell" className="flex-1" onPress={() => router.push(`/event/${event.id}/door?ring=1`)} />
        ) : stage === "near" && live ? (
          <Button title={copy.live.checkIn} icon="check" haptic="success" className="flex-1" loading={checkIn.busy} onPress={() => checkIn.run()} />
        ) : stage === "told" || stage === "fetched" ? (
          <Button title={copy.journey.whoIsComing} icon="door" className="flex-1" onPress={() => router.push(`/event/${event.id}/door`)} />
        ) : live ? (
          <Button title={copy.party.enterLiveMode} variant="live" className="flex-1" icon="live" onPress={toLive} />
        ) : null;
      if (!main) {
        return (
          <Button title={copy.common.partyChat} variant="secondary" icon="chats" className="flex-1" loading={openChat.busy} onPress={() => openChat.run(event.id)} />
        );
      }
      return (
        <View className="flex-1 flex-row gap-2.5">
          {main}
          {live && stage !== "here" && stage !== "loading" && stage !== null ? <IconButton icon="live" label={copy.party.enterLiveMode} onPress={toLive} /> : null}
          {chat}
        </View>
      );
    }
    if (isPending) {
      return (
        <Button
          title={copy.party.takeMyRequestBack}
          variant="secondary"
          icon="retry"
          className="flex-1"
          onPress={() => setConfirmWithdraw(true)}
        />
      );
    }
    if (member.loading || mine.loading) {
      return <Skeleton className="h-12 flex-1 rounded-pill" />;
    }
    // Who is on the list may not be asked to join again.
    if (unknown) {
      return <Button title={copy.common.tryAgain} icon="again" variant="secondary" className="flex-1" onPress={askAgain} />;
    }
    if (myRequest?.status === "rejected" || myRequest?.status === "blocked") {
      return (
        <Button
          title={
            myRequest.status === "rejected" ? copy.party.theHostPassedThis : copy.party.thisOnesClosedTo
          }
          variant="secondary"
          className="flex-1"
          disabled
          isStatus
        />
      );
    }
    if (left === 0) {
      return (
        <Button title={copy.party.eventIsFull} variant="secondary" className="flex-1" disabled isStatus />
      );
    }
    return (
      <Button
        title={
          event.entry.type === "paid"
            ? copy.party.requestSpot(formatPrice(event.entry.price, event.entry.currency))
            : copy.party.requestToJoin
        }
        className="flex-1"
        onPress={() => setShowJoinSheet(true)}
      />
    );
  };

  const facts = (
    <View className="gap-5">
      <Fact
        icon="calendar"
        title={dayLabel(event.startsAt, event.timezone)}
        detail={`${eventHours(event.startsAt, event.endsAt, event.timezone)}${zone ? `, ${zone}` : ""}`}
      />
      <Fact
        icon="ticket"
        title={event.entry.type === "paid" ? copy.party.entry(formatPrice(event.entry.price, event.entry.currency)) : copy.party.freeEntry}
      />
      <Fact
        icon="cake"
        title={copy.party.andOver(event.minAge ?? MIN_AGE)}
      />
      {event.dressCode ? <Fact icon="dress" title={event.dressCode} detail={copy.party.dressCode} /> : null}
    </View>
  );

  // For who is going, or waiting to hear, the address is what they came for.
  const over = state === "ended" || state === "cancelled";
  // Until the key goes back, someone may still be looking for the door.
  const keyStillOpen = guest?.stage === "coming" && state === "ended";
  const addressFirst = (isInside || isPending) && (!over || keyStillOpen);
  const where = (
    <View className="gap-3">
      <LocationPrivacyCard
        event={event}
        isInside={isInside}
        pending={isPending}
        declined={myRequest?.status === "rejected" || myRequest?.status === "blocked"}
        guest={guest}
        quiet={yes.due}
        onWhosComing={
          isHost && event.keyHour && state !== "cancelled"
            ? () => router.push(`/event/${event.id}/requests?tab=approved`)
            : undefined
        }
        onRetry={retry}
      />
      {isHost && !over ? (
        <View>
          <ListRow
            icon="send"
            title={copy.namedKeys.invite}
            subtitle={copy.namedKeys.withACode}
            chevron
            className="px-0"
            onPress={() => router.push(`/event/${event.id}/invites`)}
          />
          <ListRow
            icon="bell"
            title={copy.atTheDoor.theDoor}
            subtitle={copy.atTheDoor.whichBellAndWho}
            chevron
            className="px-0"
            onPress={() => router.push(`/event/${event.id}/door`)}
          />
          {/* Without the page for neighbours there is nothing to hang up. */}
          {NEIGHBOUR_PAGE || isDemoBackend() ? (
            <ListRow
              icon="speaker"
              title={copy.liftNote.tellTheNeighbours}
              subtitle={copy.liftNote.aNoteForTheLift}
              chevron
              className="px-0"
              onPress={() => router.push(`/event/${event.id}/neighbours`)}
            />
          ) : null}
        </View>
      ) : null}
      {/* Before the night the pen at the bottom does this; then live mode takes its place. */}
      {isHost && state === "live" ? (
        <ListRow
          icon="edit"
          title={copy.party.editTheParty}
          subtitle={copy.party.orCallItOff}
          chevron
          className="px-0"
          onPress={() => router.push(`/event/${event.id}/edit`)}
        />
      ) : null}
      {membership && !isHost && !over && myRequest?.status === "approved" ? <YourPeople event={event} request={myRequest} /> : null}
      {membership && !isHost && !over && myRequest?.status === "approved" ? <MyJob event={event} request={myRequest} /> : null}
      <View className="h-48 overflow-hidden rounded-lg bg-sunken">
        <OsmMap
          still
          center={event.location.exact ?? event.location.approx}
          pin={event.location.exact ?? undefined}
          circleRadiusM={event.location.exact ? undefined : event.location.approx.radiusM}
        />
      </View>
    </View>
  );

  const standing =
    isHost || membership || over ? null : unknown ? (
      copy.party.couldntSeeYourSpot
    ) : myRequest?.takenBack ? (
      copy.keyHour.tookYourSpotBack(hostName)
    ) : myRequest?.left ? (
      copy.keyHour.youToldThem(hostName)
    ) : null;

  /** First of all: what I do now. Somebody who only looks around gets it further down. */
  const path = isHost ? (
    <HostNext event={event} state={state} arrived={members.filter((m) => m.checkedInAt && m.role === "guest").length} />
  ) : journey.stage ? (
    <GuestJourney event={event} stage={journey.stage} request={myRequest} ring={journey.ring} members={members} />
  ) : null;
  const looking = journey.stage === "ask";

  const aside = (
    <View className="w-[360px] gap-6">
      <View className="gap-5 rounded-xl border border-edge bg-surface p-5" style={palette.lift}>
        {facts}
        <View className="gap-2.5 border-t border-line pt-5">
          {standing ? (
            <AppText variant="caption" accessibilityLiveRegion="polite">
              {standing}
            </AppText>
          ) : null}
          <View className="flex-row items-center gap-2.5">{primaryAction()}</View>
        </View>
      </View>
      {where}
    </View>
  );

  const page = (
    <View
      className="flex-1"
      importantForAccessibility={yes.show ? "no-hide-descendants" : "auto"}
      accessibilityElementsHidden={yes.show}
    >
      <Animated.ScrollView
        ref={scroller}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={two ? { paddingBottom: 64, paddingTop: 68 } : { paddingBottom: 120 + insets.bottom }}
      >
        <View className={two ? "self-center overflow-hidden rounded-xl" : undefined} style={two && { width: room }}>
          <FrameWidth width={two ? room : frame.width}>
            <EventCover event={event} height={coverHeight} onRatio={onRatio} scrolled={scrolled} />
          </FrameWidth>
        </View>

        <View className={two ? "flex-row items-start gap-12 self-center pt-8" : undefined} style={two && { width: room }}>
          <FrameWidth width={two ? room - 408 : frame.width}>
            <View className={two ? "min-w-0 flex-1 gap-9" : "gap-9 rounded-t-2xl bg-app px-5 pt-6"} style={!two && { marginTop: -COVER_OVERLAP }}>
              <View className="gap-3">
                <View className="flex-row flex-wrap items-center gap-2">
                  <Badge label={cat.label} icon={cat.icon} paint={cat.paint} />
                  <EventStateBadge event={event} />
                  <Badge {...VISIBILITY[event.visibility]} />
                </View>
                {/* A long name still has to leave room for the rest. */}
                <AppText
                  variant={event.title.length > 40 ? "title" : "hero"}
                  glow={cat.paint}
                  onLayout={({ nativeEvent: { layout } }) =>
                    // From the top of the page to the end of the name, less the bar it goes to.
                    setNameEnd(coverHeight - COVER_OVERLAP + 24 + layout.y + layout.height - insets.top - 60)
                  }
                >
                  {event.title}
                </AppText>
                <ListRow
                  left={
                    <Avatar uri={event.host.avatarUrl} name={event.host.displayName} />
                  }
                  title={event.host.displayName}
                  subtitle={
                    isHost
                      ? copy.party.youHostThis
                      : hostScore
                      ? hostLine(hostScore, 0)
                      : copy.party.yourHost(event.host.handle)
                  }
                  chevron
                  className="-mb-3 px-0"
                  onPress={() => router.push(`/user/${event.hostId}`)}
                />
              </View>

              {looking ? null : path}

              {addressFirst && !two ? (
                <View onLayout={({ nativeEvent: { layout } }) => setAddressAt(coverHeight - COVER_OVERLAP + layout.y)}>{where}</View>
              ) : null}

              {two ? null : facts}

              {looking ? path : null}

              {(state === "upcoming" || state === "startingSoon" || state === "full") && (
                <Countdown startsAt={event.startsAt} paint={cat.paint} />
              )}

              <GuestHouse
                event={event}
                guests={guests}
                over={over}
                note={
                  state === "live" && isInside
                    ? copy.party.checkedIn(checkedInCount)
                    : event.counts.pending > 0 && isHost
                      ? copy.party.waitingForYou(event.counts.pending)
                      : undefined
                }
              />

              {event.previous ? <LastTime event={event} isInside={isInside} /> : null}

              {state === "ended" ? <ReviewCard event={event} member={membership} now={now} /> : null}
              {state === "ended" && isInside && now - event.endsAt < MET_KEPT_MS ? <WhoIMet eventId={event.id} /> : null}

              {event.detailsHidden || event.description ? (
                <View className="gap-2">
                  <AppText variant="heading">{copy.party.about}</AppText>
                  <LongText>
                    {event.detailsHidden
                      ? copy.party.thisOnesPrivateThe
                      : event.description}
                  </LongText>
                </View>
              ) : null}

              {addressFirst || two ? null : where}

              {(event.music.length > 0 || event.playlistUrl) && (
                <View className="gap-3">
                  <AppText variant="heading">{copy.party.sound}</AppText>
                  <View className="flex-row flex-wrap gap-x-5 gap-y-3">
                    {event.music.map((m) => (
                      <Trait key={m} icon={musicMeta(m).icon} label={musicMeta(m).label} />
                    ))}
                  </View>
                  {event.playlistUrl ? (
                    <ListRow
                      icon="music"
                      title={copy.party.thePlaylist}
                      subtitle={event.playlistUrl.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0]}
                      chevron
                      className="px-0"
                      onPress={() => playlist.run(event.playlistUrl!)}
                    />
                  ) : null}
                </View>
              )}

              {event.amenities.length > 0 && (
                <View className="gap-3">
                  <AppText variant="heading">{copy.party.whatsThere}</AppText>
                  <ShowMore items={event.amenities} first={8}>
                    {(amenities) => (
                      <View className="flex-row flex-wrap gap-x-5 gap-y-3">
                        {amenities.map((a) => (
                          <Trait key={a} icon={amenityMeta(a).icon} label={amenityMeta(a).label} />
                        ))}
                      </View>
                    )}
                  </ShowMore>
                </View>
              )}

              {event.rules.length > 0 && (
                <View className="gap-3">
                  <AppText variant="heading">{copy.party.houseRules}</AppText>
                  <ShowMore items={event.rules} first={4}>
                    {(rules) =>
                      rules.map((r, i) => (
                        <View key={i} className="flex-row items-start gap-2.5">
                          <Icon name="check" size={20} style={{ marginTop: 2 }} />
                          <AppText className="flex-1">{r}</AppText>
                        </View>
                      ))
                    }
                  </ShowMore>
                </View>
              )}

              {isHost && state === "ended" ? (
                <ListRow
                  icon="heart"
                  title={copy.ending.thankYous}
                  subtitle={copy.ending.whatGuestsWrote}
                  chevron
                  className="px-0"
                  onPress={() => router.push(`/event/${event.id}/notes`)}
                />
              ) : null}
              {isInside && state !== "upcoming" && hasExtra(event, "wall") && (
                <ListRow
                  icon="photo"
                  title={copy.party.album(event.counts.media)}
                  subtitle={copy.party.photosAndVideosFrom}
                  chevron
                  className="px-0"
                  onPress={() => router.push(`/event/${event.id}/album`)}
                />
              )}
            </View>
          </FrameWidth>
          {two ? aside : null}
        </View>
      </Animated.ScrollView>

      {/* Nothing slides under the clock, and the way back is always there. */}
      <View pointerEvents="none" className="absolute inset-x-0 top-0" style={{ height: insets.top + 26 }}>
        <WallFade color={palette.app} side="top" strength={0.5} />
      </View>
      <Animated.View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        className="absolute inset-x-0 top-0 justify-center border-b border-line bg-app px-20 pb-1.5"
        style={[{ paddingTop: insets.top + 6, minHeight: insets.top + 60 }, barStyle]}
      >
        <Animated.View style={nameStyle}>
          <AppText variant="heading" className="text-center" numberOfLines={1}>
            {event.title}
          </AppText>
        </Animated.View>
      </Animated.View>
      <View
        pointerEvents="box-none"
        className="absolute inset-x-4 flex-row justify-between"
        style={[{ top: insets.top + 6 }, two && { left: (frame.width - room) / 2, right: (frame.width - room) / 2 }]}
      >
        <IconButton icon="back" label={copy.common.back} onPress={goBack} />
        {isHost ? null : (
          <IconButton icon="flag" label={copy.party.reportThisParty} onPress={() => setReporting(true)} />
        )}
      </View>

      {two ? null : (
        <BottomBar floating note={standing}>
          {primaryAction()}
        </BottomBar>
      )}

      <ReportSheet target="event" id={event.id} visible={reporting} onClose={() => setReporting(false)} />
      <JoinSheet
        event={event}
        answered={!!myRequest && myRequest.status !== "pending"}
        visible={showJoinSheet}
        onClose={() => setShowJoinSheet(false)}
      />

      {published && isHost && event.visibility !== "inviteOnly" ? <HostPingOffer /> : null}

      <Dialog
        visible={confirmWithdraw}
        onClose={() => setConfirmWithdraw(false)}
        icon="retry"
        title={copy.party.takeYourRequestBack}
        message={copy.party.hasntAnsweredYetYou(hostName)}
        confirmTitle={copy.party.takeItBack}
        onConfirm={() => withdraw.run()}
        loading={withdraw.busy}
        error={withdraw.error}
        closeTitle={copy.party.keepWaiting}
      />
    </View>
  );

  return (
    <View className="flex-1 bg-app">
      {page}
      {yes.show ? (
        <YesDoor event={event} awake={yes.awake} waited={yes.waited} onDone={yes.done} />
      ) : null}
    </View>
  );
}
