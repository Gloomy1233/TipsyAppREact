import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import {
  CalendarDays,
  ChevronLeft,
  Clock3,
  Flag,
  MessageCircle,
  Music2,
  Pencil,
  Radio,
  Shirt,
  Users,
} from "lucide-react-native";
import {
  useCancelJoinRequest,
  useEvent,
  useEventMembers,
  useMyMembership,
  useMyRequestFor,
  useRequestToJoin,
} from "@/hooks/useEvents";
import { useAction } from "@/hooks/useAction";
import { useNow } from "@/hooks/useNow";
import { useOpenEventChat } from "@/hooks/useOpenChat";
import { useMyProfile, useMyUserId } from "@/store/authStore";
import { getApi } from "@/services/api";
import { AppError } from "@/services/errors";
import { goBack } from "@/utils/goBack";
import { useTheme } from "@/theme/ThemeProvider";
import { amenityMeta, categoryMeta, musicMeta } from "@/constants/events";
import { deriveEventState, isEventHost, placesLeft } from "@/utils/eventState";
import { eventDateRange, dayLabel, zoneNote } from "@/utils/datetime";
import { formatPrice, pluralize } from "@/utils/format";
import { safeMediaUrl } from "@/utils/mediaUrl";
import { OsmMap } from "@/components/maps/OsmMap";
import { useCountdown } from "@/hooks/useCountdown";
import { LocationPrivacyCard } from "@/components/events/LocationPrivacyCard";
import {
  AnimatedPressable,
  AppText,
  Avatar,
  Badge,
  BirthDateField,
  Button,
  Card,
  Chip,
  IconButton,
  Input,
  NotAvailable,
  Sheet,
  Skeleton,
  Stepper,
  useToast,
} from "@/components/ui";

function CountdownStrip({ startsAt }: { startsAt: number }) {
  const { days, hours, minutes, seconds } = useCountdown(startsAt);
  const cells = [
    { v: days, l: "days" },
    { v: hours, l: "hrs" },
    { v: minutes, l: "min" },
    // Above an hour the clock moves by the minute.
    ...(days + hours === 0 ? [{ v: seconds, l: "sec" }] : []),
  ];
  return (
    <View className="flex-row gap-2">
      {cells.map((c) => (
        <View
          key={c.l}
          className="flex-1 items-center rounded-md border border-line bg-surface py-2.5"
        >
          <AppText variant="heading" className="text-brand">
            {String(c.v).padStart(2, "0")}
          </AppText>
          <AppText variant="micro">{c.l}</AppText>
        </View>
      ))}
    </View>
  );
}

export default function EventDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const toast = useToast();
  const userId = useMyUserId();

  const me = useMyProfile();
  const { membership, loading: memberLoading } = useMyMembership(id);
  const { event, loading, error, retry } = useEvent(id, !!membership);
  const { request: myRequest, loading: requestLoading } = useMyRequestFor(id);
  const requestToJoin = useRequestToJoin(id ?? "");
  const cancelRequest = useCancelJoinRequest(id ?? "");
  const openChat = useOpenEventChat();

  const [showJoinSheet, setShowJoinSheet] = useState(false);
  const [joinMessage, setJoinMessage] = useState("");
  const [plusOnes, setPlusOnes] = useState(0);
  const [birthDate, setBirthDate] = useState<number | null>(null);

  // Turns "live" and "over" by itself while the page is open.
  const now = useNow(event?.startsAt ?? 0, event?.endsAt ?? 0);
  const state = event ? deriveEventState(event, now) : "upcoming";
  const isHost = isEventHost(event, userId);
  const isInside = isHost || !!membership;
  const isPending = myRequest?.status === "pending";
  const { members } = useEventMembers(id, isInside);
  const asksBirthDate = !!event?.minAge && me?.age === null;

  const checkedInCount = useMemo(
    () => members.filter((m) => m.checkedInAt).length,
    [members],
  );

  const join = useAction(
    async () => {
      if (asksBirthDate && userId) {
        if (birthDate === null) throw new AppError("Pick your birthday first.");
        await getApi().setBirthDate(userId, birthDate);
      }
      await requestToJoin.mutateAsync({ message: joinMessage.trim() || null, plusOnes });
      setShowJoinSheet(false);
      setJoinMessage("");
      setPlusOnes(0);
      toast.show(
        "success",
        "Request sent 🎉",
        "You'll get a ping the moment the host answers.",
      );
    },
    { title: "Couldn't send your request" },
  );
  const withdraw = useAction(
    async () => {
      await cancelRequest.mutateAsync();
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

  if (loading && !event) {
    return (
      <View className="flex-1 bg-app px-5" style={{ paddingTop: insets.top + 60 }}>
        <Skeleton className="h-72 w-full rounded-xl" />
        <Skeleton className="mt-4 h-7 w-3/4" />
        <Skeleton className="mt-2 h-4 w-1/2" />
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
            icon={<Users size={16} color="#FFF" />}
          />
          {state === "live" ? (
            <Button
              title="Live mode"
              variant="live"
              className="flex-1"
              icon={<Radio size={16} color="#FFF" />}
              onPress={() => router.push(`/event/${event.id}/live`)}
            />
          ) : state === "ended" || state === "cancelled" ? null : (
            <IconButton
              className="h-12 w-12"
              onPress={() => router.push(`/event/${event.id}/edit`)}
            >
              <Pencil size={18} color={palette.ink} />
            </IconButton>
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
              icon={<Radio size={16} color="#FFF" />}
              onPress={() => router.push(`/event/${event.id}/live`)}
            />
          ) : (
            <Button
              title="You're in 🎊"
              variant="secondary"
              className="flex-1"
              disabled
              isStatus
            />
          )}
          <IconButton className="h-12 w-12" onPress={() => openChat.run(event.id)}>
            <MessageCircle size={18} color={palette.ink} />
          </IconButton>
        </View>
      );
    }
    if (isPending) {
      return (
        <Button
          title="Request pending. Tap to cancel"
          variant="secondary"
          className="flex-1"
          loading={withdraw.busy}
          onPress={() => withdraw.run()}
        />
      );
    }
    if (memberLoading || requestLoading) {
      return <Skeleton className="h-12 flex-1 rounded-full" />;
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
            ? `Request spot · ${formatPrice(event.entry.price, event.entry.currency)}`
            : "Request to join"
        }
        className="flex-1"
        onPress={() => setShowJoinSheet(true)}
      />
    );
  };

  return (
    <View className="flex-1 bg-app">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* Hero */}
        <View style={{ height: 380 }}>
          {safeMediaUrl(event.coverUrl) ? (
            <Image
              source={{ uri: safeMediaUrl(event.coverUrl)! }}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
              transition={220}
            />
          ) : (
            <LinearGradient colors={cat.gradient} style={{ width: "100%", height: "100%" }} />
          )}
          <LinearGradient
            colors={["rgba(5,5,15,0.55)", "transparent", "rgba(5,5,15,0.65)", palette.app]}
            locations={[0, 0.35, 0.8, 1]}
            className="absolute inset-0"
          />
          <View
            className="absolute left-5 right-5 flex-row items-center justify-between"
            style={{ top: insets.top + 6 }}
          >
            <IconButton
              glass
              onPress={goBack}
            >
              <ChevronLeft size={22} color="#FFF" />
            </IconButton>
            <View className="flex-row gap-2">
              <IconButton
                glass
                onPress={() => report.run()}
              >
                <Flag size={18} color="#FFF" />
              </IconButton>
            </View>
          </View>

          <View className="absolute inset-x-5 bottom-4 gap-2.5">
            <View className="flex-row items-center gap-2">
              {state === "live" ? (
                <Badge label="Live now" tone="live" dot />
              ) : state === "startingSoon" ? (
                <Badge label="Starting soon" tone="warning" />
              ) : state === "full" ? (
                <Badge label="Full" tone="danger" />
              ) : state === "cancelled" ? (
                <Badge label="Cancelled" tone="danger" />
              ) : null}
              <Badge label={`${cat.emoji} ${cat.label}`} tone="brand" />
              <Badge
                label={
                  event.visibility === "public"
                    ? "Public"
                    : event.visibility === "private"
                      ? "Private"
                      : "Invite only"
                }
                tone="neutral"
              />
            </View>
            <AppText variant="hero" className="text-white" numberOfLines={3}>
              {event.title}
            </AppText>
          </View>
        </View>

        <View className="gap-4 px-5 pt-4">
          {/* Host row */}
          <AnimatedPressable
            pressScale={0.98}
            onPress={() => router.push(`/user/${event.hostId}`)}
            className="flex-row items-center gap-3 rounded-lg border border-line bg-surface p-3.5"
          >
            <Avatar
              uri={event.host.avatarUrl}
              name={event.host.displayName}
              size="md"
              verified={event.host.isVerified}
            />
            <View className="flex-1">
              <AppText variant="bodySemibold">{event.host.displayName}</AppText>
              <AppText variant="micro">
                Host · @{event.host.handle}
                {event.host.rating > 0 ? ` · ★ ${event.host.rating.toFixed(1)}` : ""}
              </AppText>
            </View>
            <AppText variant="captionMedium" className="text-brand">
              View
            </AppText>
          </AnimatedPressable>

          {/* Countdown */}
          {(state === "upcoming" || state === "startingSoon") && (
            <Animated.View entering={FadeInDown.springify().damping(17)}>
              <CountdownStrip startsAt={event.startsAt} />
            </Animated.View>
          )}

          {/* When / capacity / entry */}
          <Card className="gap-3.5 p-4">
            <View className="flex-row items-center gap-3">
              <CalendarDays size={17} color={palette.brand} />
              <View className="flex-1">
                <AppText variant="bodyMedium">{dayLabel(event.startsAt, event.timezone)}</AppText>
                <AppText variant="caption">
                  {eventDateRange(event.startsAt, event.endsAt, event.timezone)}
                  {zone ? ` · ${zone}` : ""}
                </AppText>
              </View>
            </View>
            <View className="h-px bg-line" />
            <View className="flex-row items-center gap-3">
              <Users size={17} color={palette.brand} />
              <View className="flex-1">
                <AppText variant="bodyMedium">
                  {event.counts.approved}/{event.capacity} going
                  {event.counts.pending > 0 && isHost
                    ? ` · ${event.counts.pending} pending`
                    : ""}
                </AppText>
                <AppText variant="caption">
                  {event.minAge ? `${event.minAge}+ only` : "All ages"}
                  {left > 0 && left <= 10 && state !== "ended" && state !== "cancelled"
                    ? ` · ${pluralize(left, "place")} left`
                    : ""}
                  {state === "live" && isInside ? ` · ${checkedInCount} checked in` : ""}
                </AppText>
              </View>
            </View>
            <View className="h-px bg-line" />
            <View className="flex-row items-center gap-3">
              <Clock3 size={17} color={palette.brand} />
              <View className="flex-1">
                <AppText variant="bodyMedium">
                  {formatPrice(event.entry.price, event.entry.currency)} entry
                </AppText>
                {event.dressCode ? (
                  <View className="flex-row items-center gap-1.5">
                    <Shirt size={12} color={palette.inkFaint} />
                    <AppText variant="caption">{event.dressCode}</AppText>
                  </View>
                ) : null}
              </View>
            </View>
          </Card>

          {/* Location privacy */}
          <LocationPrivacyCard event={event} isInside={isInside} onRetry={retry} />

          <View className="h-44 overflow-hidden rounded-lg border border-line bg-sunken">
            <OsmMap
              center={event.location.approx}
              pin={event.location.exact ?? undefined}
              circleRadiusM={event.location.approx.radiusM}
            />
          </View>

          {/* About */}
          <View>
            <AppText variant="heading" className="mb-2">
              About
            </AppText>
            <AppText variant="body" className="text-ink-dim leading-6">
              {event.detailsHidden
                ? "This one's private. The plan, the house rules and the guest list open up once the host lets you in."
                : event.description}
            </AppText>
          </View>

          {/* Music */}
          {event.music.length > 0 && (
            <View>
              <AppText variant="heading" className="mb-2.5">
                Sound
              </AppText>
              <View className="flex-row flex-wrap gap-2">
                {event.music.map((m) => {
                  const meta = musicMeta(m);
                  return <Chip key={m} label={meta.label} emoji={meta.emoji} size="sm" />;
                })}
                {event.playlistUrl && (
                  <Chip
                    label="Playlist"
                    size="sm"
                    icon={<Music2 size={12} color={palette.success} />}
                  />
                )}
              </View>
            </View>
          )}

          {/* Amenities */}
          {event.amenities.length > 0 && (
            <View>
              <AppText variant="heading" className="mb-2.5">
                What&apos;s there
              </AppText>
              <View className="flex-row flex-wrap gap-2">
                {event.amenities.map((a) => {
                  const meta = amenityMeta(a);
                  return <Chip key={a} label={meta.label} emoji={meta.emoji} size="sm" />;
                })}
              </View>
            </View>
          )}

          {/* Rules */}
          {event.rules.length > 0 && (
            <Card className="gap-2 p-4">
              <AppText variant="subheading">House rules</AppText>
              {event.rules.map((r, i) => (
                <View key={i} className="flex-row items-start gap-2">
                  <AppText variant="body" className="text-brand">
                    ·
                  </AppText>
                  <AppText variant="body" className="flex-1 text-ink-dim">
                    {r}
                  </AppText>
                </View>
              ))}
            </Card>
          )}

          {/* Guests preview */}
          {guests.length > 0 && (
            <View>
              <View className="mb-2.5 flex-row items-center justify-between">
                <AppText variant="heading">
                  {pluralize(event.counts.approved, "person", "people")} going
                </AppText>
                {isInside && state !== "upcoming" && (
                  <AnimatedPressable onPress={() => router.push(`/event/${event.id}/album`)}>
                    <AppText variant="captionMedium" className="text-brand">
                      Album ({event.counts.media})
                    </AppText>
                  </AnimatedPressable>
                )}
              </View>
              <View className="flex-row items-center">
                {guests.slice(0, 8).map((g, i) => (
                  <View key={g.key} style={{ marginLeft: i === 0 ? 0 : -10 }}>
                    <Avatar uri={g.avatarUrl} name={g.displayName} size="sm" />
                  </View>
                ))}
                {event.counts.approved > Math.min(8, guests.length) && (
                  <View className="ml-2 h-9 items-center justify-center rounded-full bg-sunken px-2.5">
                    <AppText variant="micro">+{event.counts.approved - Math.min(8, guests.length)}</AppText>
                  </View>
                )}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Sticky action bar */}
      <View
        className="absolute inset-x-0 bottom-0 border-t border-line bg-app/95 px-5 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 14) }}
      >
        <View className="flex-row items-center gap-2.5">{primaryAction()}</View>
      </View>

      {/* Join sheet */}
      <Sheet visible={showJoinSheet} onClose={() => setShowJoinSheet(false)}>
        <AppText variant="heading" className="mb-1">
          Request a spot
        </AppText>
        <AppText variant="caption" className="mb-5">
          {event.location.hiddenUntilApproved
            ? "The exact address unlocks when the host approves you."
            : "The host reviews every request."}
        </AppText>

        <Input
          label="Message to the host (optional)"
          placeholder="Hey! Big fan of rooftop disco…"
          multiline
          multilineHeight={80}
          value={joinMessage}
          onChangeText={setJoinMessage}
          maxLength={500}
          containerClassName="mb-5"
        />

        <View className="mb-6 flex-row items-center justify-between">
          <View>
            <AppText variant="bodyMedium">Bringing friends?</AppText>
            <AppText variant="caption">
              {left <= 5 ? `${pluralize(left, "place")} left, you included` : "Subject to host approval"}
            </AppText>
          </View>
          <Stepper value={plusOnes} onChange={setPlusOnes} min={0} max={Math.min(5, left - 1)} />
        </View>

        {asksBirthDate && (
          <View className="mb-6">
            <BirthDateField
              value={birthDate}
              onChange={setBirthDate}
              hint={`This party is ${event.minAge}+. The host sees your age, not the date. You can't change it later.`}
            />
          </View>
        )}

        {join.error && (
          <AppText variant="caption" className="mb-3 text-danger">
            {join.error}
          </AppText>
        )}
        <Button
          title="Send request"
          size="lg"
          fullWidth
          loading={join.busy}
          onPress={() => join.run()}
        />
      </Sheet>
    </View>
  );
}
