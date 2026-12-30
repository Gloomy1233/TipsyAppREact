import React, { useMemo, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PartyDoor } from "@/components/door/PartyDoor";
import { Icon } from "@/components/icons/Icon";
import {
  useCancelJoinRequest,
  useEvent,
  useEventMembers,
  useMyMembership,
  useMyRequestFor,
} from "@/hooks/useEvents";
import { useAction } from "@/hooks/useAction";
import { useNow } from "@/hooks/useNow";
import { useOpenEventChat } from "@/hooks/useOpenChat";
import { useMyUserId } from "@/store/authStore";
import { getApi } from "@/services/api";
import { goBack } from "@/utils/goBack";
import { duration } from "@/theme/motion";
import { paintClass } from "@/theme/palette";
import { amenityMeta, categoryMeta, musicMeta } from "@/constants/events";
import { deriveEventState, isEventHost, placesLeft } from "@/utils/eventState";
import { eventHours, dayLabel, zoneNote } from "@/utils/datetime";
import { formatPrice, pluralize } from "@/utils/format";
import { OsmMap } from "@/components/maps/OsmMap";
import { useCountdown } from "@/hooks/useCountdown";
import { EventStateBadge } from "@/components/events/EventStateBadge";
import { JoinSheet } from "@/components/events/JoinSheet";
import { LocationPrivacyCard } from "@/components/events/LocationPrivacyCard";
import {
  AppText,
  Avatar,
  AvatarGroup,
  Button,
  Dialog,
  Fact,
  IconButton,
  ListRow,
  NotAvailable,
  Skeleton,
  Trait,
  useToast,
} from "@/components/ui";
import { cn } from "@/utils/cn";

/** The two biggest units are enough: "2 days 5 h", and in the last hour "12 min 40 s". */
function Countdown({ startsAt, className }: { startsAt: number; className?: string }) {
  const { days, hours, minutes, seconds } = useCountdown(startsAt);
  const left = days
    ? `${pluralize(days, "day")} ${hours} h`
    : hours
      ? `${hours} h ${minutes} min`
      : `${minutes} min ${seconds} s`;
  return (
    <AppText variant="subheading" className={className}>
      Doors open in {left}
    </AppText>
  );
}

const VISIBILITY = {
  public: { icon: "show", label: "Public" },
  private: { icon: "lock", label: "Private" },
  inviteOnly: { icon: "mail", label: "Invite only" },
} as const;

export default function EventDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const toast = useToast();
  const userId = useMyUserId();

  const { membership, loading: memberLoading } = useMyMembership(id);
  const { event, loading, error, retry } = useEvent(id, !!membership);
  const { request: myRequest, loading: requestLoading } = useMyRequestFor(id);
  const cancelRequest = useCancelJoinRequest(id ?? "");
  const openChat = useOpenEventChat();

  const [showJoinSheet, setShowJoinSheet] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  // Turns "live" and "over" by itself while the page is open.
  const now = useNow(event?.startsAt ?? 0, event?.endsAt ?? 0);
  const state = event ? deriveEventState(event, now) : "upcoming";
  const isHost = isEventHost(event, userId);
  const isInside = isHost || !!membership;
  const isPending = myRequest?.status === "pending";
  const { members } = useEventMembers(id, isInside);

  const checkedInCount = useMemo(
    () => members.filter((m) => m.checkedInAt).length,
    [members],
  );

  const withdraw = useAction(
    async () => {
      await cancelRequest.mutateAsync();
      setConfirmWithdraw(false);
      toast.show("info", "Request cancelled");
    },
    { title: "Couldn't cancel it" },
  );
  const report = useAction(
    async () => {
      if (!userId || !event) return;
      await getApi().submitReport(userId, "event", event.id, "other", null);
      toast.show("info", "Report sent", "Thanks for keeping Tipsy safe.");
    },
    { title: "Couldn't send the report" },
  );

  const doorWidth = Math.min(width - 40, 460);
  const doorHeight = Math.min(doorWidth, height * 0.42);

  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scrolled.set(e.contentOffset.y));
  // The name takes its place in the bar as it leaves the page.
  const [nameEnd, setNameEnd] = useState(doorHeight + 120);
  const barStyle = useAnimatedStyle(() => ({
    opacity: withTiming(scrolled.get() > doorHeight - 54 ? 1 : 0, { duration: duration.press }),
  }));
  const nameStyle = useAnimatedStyle(() => ({
    opacity: withTiming(scrolled.get() > nameEnd ? 1 : 0, { duration: duration.quick }),
  }));

  if (loading && !event) {
    return (
      <View className="flex-1 bg-app px-5" style={{ paddingTop: insets.top + 6 }}>
        <Skeleton
          className="w-full"
          style={{ height: doorHeight, borderTopLeftRadius: 999, borderTopRightRadius: 999 }}
        />
        <Skeleton className="mt-8 h-10 w-3/4" />
        <Skeleton className="mt-3 h-5 w-1/2" />
        <Skeleton className="mt-8 h-14 w-full" />
      </View>
    );
  }
  if (!event) {
    return (
      <NotAvailable
        title="This party isn't here"
        message="It was removed, or it's invite only and you're not on the list yet."
        error={error}
        onRetry={retry}
      />
    );
  }

  const left = placesLeft(event);
  const zone = zoneNote(event.startsAt, event.timezone);
  const guests = isInside
    ? members.map((m) => ({ key: m.id, ...m.user }))
    : event.guestPreview.map((g, i) => ({ key: String(i), ...g }));

  const cat = categoryMeta(event.category);

  const primaryAction = () => {
    if (isHost) {
      return (
        <View className="flex-1 flex-row gap-2.5">
          <Button
            title="Manage requests"
            className="flex-1"
            onPress={() => router.push(`/event/${event.id}/requests`)}
            icon="people"
          />
          {state === "live" ? (
            <Button
              title="Live mode"
              variant="live"
              className="flex-1"
              icon="live"
              onPress={() => router.push(`/event/${event.id}/live`)}
            />
          ) : state === "ended" || state === "cancelled" ? null : (
            <IconButton
              icon="edit"
              label="Edit the party"
              onPress={() => router.push(`/event/${event.id}/edit`)}
            />
          )}
        </View>
      );
    }
    if (state === "cancelled" || state === "ended") {
      return (
        <Button
          title={state === "cancelled" ? "Event cancelled" : "Event ended"}
          variant="secondary"
          className="flex-1"
          disabled
          isStatus
        />
      );
    }
    if (membership) {
      return (
        <View className="flex-1 flex-row gap-2.5">
          {state === "live" ? (
            <Button
              title="Enter live mode"
              variant="live"
              className="flex-1"
              icon="live"
              onPress={() => router.push(`/event/${event.id}/live`)}
            />
          ) : (
            <Button
              title="You're in"
              variant="success"
              icon="doorOpen"
              className="flex-1"
              disabled
              isStatus
            />
          )}
          <IconButton
            icon="chats"
            label="Party chat"
            loading={openChat.busy}
            onPress={() => openChat.run(event.id)}
          />
        </View>
      );
    }
    if (isPending) {
      return (
        <Button
          title="Request pending"
          accessibilityHint="Lets you take it back"
          variant="secondary"
          icon="knock"
          className="flex-1"
          onPress={() => setConfirmWithdraw(true)}
        />
      );
    }
    if (memberLoading || requestLoading) {
      return <Skeleton className="h-12 flex-1 rounded-md" />;
    }
    if (myRequest?.status === "rejected" || myRequest?.status === "blocked") {
      return (
        <Button
          title={
            myRequest.status === "rejected" ? "The host passed this time" : "This one's closed to you"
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
        <Button title="Event is full" variant="secondary" className="flex-1" disabled isStatus />
      );
    }
    return (
      <Button
        title={
          event.entry.type === "paid"
            ? `Request spot, ${formatPrice(event.entry.price, event.entry.currency)}`
            : "Request to join"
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
        icon="people"
        title={`${event.counts.approved} of ${event.capacity} going${
          event.counts.pending > 0 && isHost ? `, ${event.counts.pending} waiting` : ""
        }`}
        detail={
          state === "live" && isInside
            ? `${checkedInCount} checked in`
            : left > 0 && left <= 10 && state !== "ended" && state !== "cancelled"
              ? `${pluralize(left, "place")} left`
              : undefined
        }
        right={<AvatarGroup people={guests} total={event.counts.approved} max={3} />}
      />
      <Fact
        icon="ticket"
        title={event.entry.type === "paid" ? `${formatPrice(event.entry.price, event.entry.currency)} entry` : "Free entry"}
      />
      <Fact
        icon="cake"
        title={event.minAge ? `${event.minAge} and over` : "All ages"}
      />
      {event.dressCode ? <Fact icon="dress" title={event.dressCode} detail="Dress code" /> : null}
    </View>
  );

  return (
    <View className="flex-1 bg-app">
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}
      >
        {/* The front of the house. The buttons sit where the arch leaves room. */}
        <View
          className={cn("items-center", paintClass[cat.paint].wash)}
          style={{ paddingTop: insets.top + 6 }}
        >
          <PartyDoor
            category={event.category}
            coverUrl={event.coverUrl}
            live={state === "live"}
            width={doorWidth}
            height={doorHeight}
            swings
          />
        </View>

        <View className="gap-9 px-5 pt-5">
          <View className="gap-3">
            <View className="flex-row flex-wrap items-center gap-x-4 gap-y-2">
              <EventStateBadge event={event} />
              <Trait icon={cat.icon} label={cat.label} />
              <Trait {...VISIBILITY[event.visibility]} />
            </View>
            {/* A long name still has to leave room for the rest. */}
            <AppText
              variant={event.title.length > 40 ? "title" : "hero"}
              onLayout={({ nativeEvent: { layout } }) =>
                // From the top of the page to the end of the name, less the bar it goes to.
                setNameEnd(doorHeight + 20 + layout.y + layout.height - 60)
              }
            >
              {event.title}
            </AppText>
            {(state === "upcoming" || state === "startingSoon" || state === "full") && (
              <Countdown startsAt={event.startsAt} className={paintClass[cat.paint].mark} />
            )}
            <ListRow
              left={
                <Avatar
                  uri={event.host.avatarUrl}
                  name={event.host.displayName}
                  verified={event.host.isVerified}
                />
              }
              title={event.host.displayName}
              subtitle={
                event.host.rating > 0
                  ? `Your host, rated ${event.host.rating.toFixed(1)}`
                  : `Your host, @${event.host.handle}`
              }
              chevron
              className="-mb-3 px-0"
              onPress={() => router.push(`/user/${event.hostId}`)}
            />
          </View>

          {facts}

          <View className="gap-3">
            <LocationPrivacyCard
              event={event}
              isInside={isInside}
              pending={isPending}
              onRetry={retry}
            />
            <View className="h-48 overflow-hidden rounded-lg bg-sunken">
              <OsmMap
                center={event.location.approx}
                pin={event.location.exact ?? undefined}
                circleRadiusM={event.location.approx.radiusM}
              />
            </View>
          </View>

          <View className="gap-2">
            <AppText variant="heading">About</AppText>
            <AppText>
              {event.detailsHidden
                ? "This one's private. The plan, the house rules and the guest list open up once the host lets you in."
                : event.description}
            </AppText>
          </View>

          {event.music.length > 0 && (
            <View className="gap-3">
              <AppText variant="heading">Sound</AppText>
              <View className="flex-row flex-wrap gap-x-5 gap-y-3">
                {event.music.map((m) => (
                  <Trait key={m} icon={musicMeta(m).icon} label={musicMeta(m).label} />
                ))}
              </View>
            </View>
          )}

          {event.amenities.length > 0 && (
            <View className="gap-3">
              <AppText variant="heading">What&apos;s there</AppText>
              <View className="flex-row flex-wrap gap-x-5 gap-y-3">
                {event.amenities.map((a) => (
                  <Trait key={a} icon={amenityMeta(a).icon} label={amenityMeta(a).label} />
                ))}
              </View>
            </View>
          )}

          {event.rules.length > 0 && (
            <View className="gap-3">
              <AppText variant="heading">House rules</AppText>
              {event.rules.map((r, i) => (
                <View key={i} className="flex-row items-start gap-2.5">
                  <Icon name="check" size={20} style={{ marginTop: 2 }} />
                  <AppText className="flex-1">{r}</AppText>
                </View>
              ))}
            </View>
          )}

          {isInside && state !== "upcoming" && (
            <ListRow
              icon="photo"
              title={`Album (${event.counts.media})`}
              subtitle="Photos and videos from the night"
              chevron
              className="px-0"
              onPress={() => router.push(`/event/${event.id}/album`)}
            />
          )}
        </View>
      </Animated.ScrollView>

      {/* Nothing slides under the clock, and the way back is always there. */}
      <View
        pointerEvents="none"
        className={cn("absolute inset-x-0 top-0", paintClass[cat.paint].wash)}
        style={{ height: insets.top }}
      />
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
        style={{ top: insets.top + 6 }}
      >
        <IconButton icon="back" label="Back" onPress={goBack} />
        <IconButton icon="flag" label="Report this party" loading={report.busy} onPress={() => report.run()} />
      </View>

      {/* Within reach of a thumb, wherever the page is. */}
      <View
        className="absolute inset-x-0 bottom-0 border-t border-line bg-elevated px-5 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 14) }}
      >
        <View className="flex-row items-center gap-2.5">{primaryAction()}</View>
      </View>

      <JoinSheet event={event} visible={showJoinSheet} onClose={() => setShowJoinSheet(false)} />

      <Dialog
        visible={confirmWithdraw}
        onClose={() => setConfirmWithdraw(false)}
        icon="knock"
        title="Take your request back?"
        message={`${event.host.displayName.split(" ")[0]} hasn't answered yet. You can always ask again.`}
        confirmTitle="Take it back"
        onConfirm={() => withdraw.run()}
        loading={withdraw.busy}
        error={withdraw.error}
        closeTitle="Keep waiting"
      />
    </View>
  );
}
