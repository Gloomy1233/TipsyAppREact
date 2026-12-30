import React, { useEffect, useState } from "react";
import { BackHandler, Platform, ScrollView, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import Animated, { FadeIn } from "react-native-reanimated";
import { Icon } from "@/components/icons/Icon";
import dayjs from "dayjs";
import { AMENITIES, DRESS_CODES, EVENT_CATEGORIES, MUSIC_GENRES } from "@/constants/events";
import type { EventVisibility, TipsyEvent } from "@/types/models";
import { useAction } from "@/hooks/useAction";
import { useCreateEvent, useEvent } from "@/hooks/useEvents";
import { useEventDraft } from "@/hooks/useEventDraft";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";
import { useNow } from "@/hooks/useNow";
import { useMyUserId } from "@/store/authStore";
import { useLocationStore } from "@/store/locationStore";
import { AddressSearchField } from "@/components/events/AddressSearchField";
import { CoverPicker } from "@/components/events/CoverPicker";
import { OsmMap } from "@/components/maps/OsmMap";
import { firstUnfinished, LIMITS, STEPS, stepProblem, toEventInput } from "@/utils/eventDraft";
import { dayLabel } from "@/utils/datetime";
import { deriveEventState } from "@/utils/eventState";
import { goBack } from "@/utils/goBack";
import { pluralize } from "@/utils/format";
import { duration } from "@/theme/motion";
import {
  AnimatedPressable,
  AppText,
  Button,
  Card,
  Chip,
  Header,
  IconButton,
  Input,
  KeyboardSpace,
  ListRow,
  NotAvailable,
  SegmentedControl,
  Sheet,
  Skeleton,
  Stepper,
  useToast,
} from "@/components/ui";
import { cn } from "@/utils/cn";

const toggle = <T,>(list: T[], item: T): T[] =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

/** A new party. With `from`, a past one of mine again: all filled in, on a new date. */
export default function CreateEvent() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return from ? <CreateFrom id={from} /> : <Wizard />;
}

function CreateFrom({ id }: { id: string }) {
  const userId = useMyUserId();
  const { event, loading, error, retry } = useEvent(id, true);
  if (loading && !event) {
    return (
      <View className="flex-1 bg-app">
        <Header title="Host it again" />
        <View className="gap-5 px-5 pt-2">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-14 w-full" />
        </View>
      </View>
    );
  }
  if (!event || event.hostId !== userId || !["ended", "cancelled"].includes(deriveEventState(event))) {
    return (
      <NotAvailable
        title="Not this one"
        message="You can host your own parties again, once they're over."
        error={error}
        onRetry={retry}
      />
    );
  }
  return <Wizard from={event} />;
}

function Wizard({ from }: { from?: TipsyEvent }) {
  const router = useRouter();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { coords, precise } = useLocationStore();
  const createEvent = useCreateEvent();
  const { draft, touched, set, discard, keep, typeAddress, chooseAddress, placePin } =
    useEventDraft(from);
  const now = useNow(draft.startsAt);
  const keyboardOpen = useKeyboardHeight() > 0;
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const { step } = draft;
  const stepName = STEPS[step];
  const problem = stepProblem(draft, stepName, now);
  const timePassed = draft.startsAt <= now;

  const goTo = (next: number) => {
    // Avoid Android DateTimePicker dialog + unmount crashes on EAS builds
    setShowDatePicker(false);
    setShowTimePicker(false);
    set({ step: next });
  };
  const back = () => {
    if (step > 0) goTo(step - 1);
    else if (touched) setConfirmLeave(true);
    else goBack();
  };

  // Android's own back button does the same as ours.
  useEffect(() => {
    if (!focused) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  });

  const publish = useAction(
    async () => {
      const unfinished = firstUnfinished(draft);
      if (unfinished >= 0) {
        goTo(unfinished);
        return;
      }
      const id = await createEvent.mutateAsync(toEventInput(draft));
      discard();
      toast.show(
        "success",
        draft.previous ? "Your party is back" : "Your party is up",
        draft.visibility === "inviteOnly"
          ? "Only you can see it for now."
          : draft.previous
            ? "Everyone from last time just heard about it."
            : "Guests nearby can now find it.",
      );
      router.replace(`/event/${id}`);
    },
    { title: "Couldn't publish your party" },
  );

  return (
    <KeyboardSpace>
      {/* Header */}
      <View
        className="flex-row items-center gap-3 px-5 pb-3"
        style={{ paddingTop: insets.top + 6 }}
      >
        <IconButton
          icon={step === 0 ? "close" : "back"}
          label={step === 0 ? "Close" : "Back"}
          onPress={back}
        />
        <View className="flex-1">
          <AppText variant="heading">{from ? "Host it again" : "New event"}</AppText>
          <AppText variant="caption">
            Step {step + 1} of {STEPS.length}: {stepName}
          </AppText>
        </View>
      </View>

      {/* Progress */}
      <View className="flex-row gap-1.5 px-5 pb-4">
        {STEPS.map((s, i) => (
          <View
            key={s}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              i <= step ? "bg-brand" : "bg-sunken",
            )}
          />
        ))}
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-5 pb-8"
      >
        {stepName === "Basics" && (
          <Animated.View
            key="basics"
            entering={FadeIn.duration(duration.quick)}
            className="gap-5"
          >
            {from && draft.previous ? (
              <Card className="p-4">
                <View className="flex-row items-center gap-3">
                  <Icon name="again" size={26} />
                  <View className="flex-1">
                    <AppText variant="subheading">{from.title}</AppText>
                    <AppText variant="caption">
                      {dayLabel(from.startsAt, from.timezone)}, {pluralize(from.counts.approved, "person was", "people were")} there
                    </AppText>
                  </View>
                </View>
                {from.counts.media > 0 ? (
                  <ListRow
                    className="-mb-2 mt-2 px-0"
                    icon="photo"
                    title="Show last time's album"
                    subtitle={`${pluralize(from.counts.media, "photo")} and videos, only for people you let in`}
                    switchValue={draft.previous.albumShared}
                    onSwitchChange={(albumShared) =>
                      draft.previous && set({ previous: { ...draft.previous, albumShared } })
                    }
                  />
                ) : null}
              </Card>
            ) : null}

            <CoverPicker
              value={{ photo: draft.coverUri, video: draft.coverVideoUri, photoFromVideo: draft.coverFromVideo }}
              onChange={({ photo, video, photoFromVideo }) =>
                set({ coverUri: photo, coverVideoUri: video, coverFromVideo: photoFromVideo })
              }
            />

            <Input
              label="Title"
              placeholder="Neon Nights: Balcony Edition"
              value={draft.title}
              onChangeText={(title) => set({ title })}
              maxLength={LIMITS.title}
            />
            <Input
              label="Description"
              placeholder="What should guests expect? Vibe, plan, what to bring…"
              multiline
              multilineHeight={120}
              value={draft.description}
              onChangeText={(description) => set({ description })}
              maxLength={LIMITS.description}
              hint={
                draft.description.trim().length < 20
                  ? `${draft.description.trim().length}/20 characters minimum`
                  : `${draft.description.length}/${LIMITS.description}`
              }
            />

            <View>
              <AppText variant="label" className="mb-2.5">
                Category
              </AppText>
              <View className="flex-row flex-wrap gap-2">
                {EVENT_CATEGORIES.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.label}
                    icon={c.icon}
                    selected={draft.category === c.id}
                    onPress={() => set({ category: c.id })}
                  />
                ))}
              </View>
            </View>

            {/* Date & time */}
            <View>
              <AppText variant="label" className="mb-2.5">
                When
              </AppText>
              <View className="flex-row gap-2.5">
                <AnimatedPressable
                  className="flex-1 rounded-md border border-line-strong bg-surface px-4 py-3"
                  onPress={() => setShowDatePicker(true)}
                >
                  <AppText variant="caption">Date</AppText>
                  <AppText variant="bodyMedium">
                    {dayjs(draft.startsAt).format("ddd, D MMM YYYY")}
                  </AppText>
                </AnimatedPressable>
                <AnimatedPressable
                  className="flex-1 rounded-md border border-line-strong bg-surface px-4 py-3"
                  onPress={() => setShowTimePicker(true)}
                >
                  <AppText variant="caption">Doors open</AppText>
                  <AppText variant="bodyMedium">
                    {dayjs(draft.startsAt).format("HH:mm")}
                  </AppText>
                </AnimatedPressable>
              </View>
              {showDatePicker && (
                <DateTimePicker
                  value={new Date(draft.startsAt)}
                  mode="date"
                  minimumDate={new Date()}
                  onChange={(_, date) => {
                    setShowDatePicker(Platform.OS === "ios");
                    if (date) {
                      const d = dayjs(draft.startsAt);
                      set({
                        startsAt: dayjs(date).hour(d.hour()).minute(d.minute()).second(0).millisecond(0).valueOf(),
                      });
                    }
                  }}
                />
              )}
              {showTimePicker && (
                <DateTimePicker
                  value={new Date(draft.startsAt)}
                  mode="time"
                  is24Hour
                  onChange={(_, date) => {
                    setShowTimePicker(Platform.OS === "ios");
                    if (date) {
                      const d = dayjs(date);
                      set({ startsAt: dayjs(draft.startsAt).hour(d.hour()).minute(d.minute()).valueOf() });
                    }
                  }}
                />
              )}
              {timePassed && (
                <View className="mt-3 flex-row items-center gap-3 rounded-md bg-warning-soft px-4 py-3">
                  <AppText variant="captionMedium" className="flex-1 text-ink">
                    That time has already passed.
                  </AppText>
                  <Button
                    title="Tomorrow"
                    variant="secondary"
                    size="sm"
                    onPress={() => {
                      const d = dayjs(draft.startsAt);
                      const next = dayjs().hour(d.hour()).minute(d.minute()).second(0).millisecond(0);
                      set({ startsAt: next.add(1, "day").valueOf() });
                    }}
                  />
                </View>
              )}
              <View className="mt-3 flex-row items-center justify-between">
                <AppText variant="bodyMedium">Duration</AppText>
                <View className="flex-row items-center gap-3">
                  <Stepper label="Hours" value={draft.durationH} onChange={(durationH) => set({ durationH })} min={1} max={24} />
                  <AppText variant="caption">hours</AppText>
                </View>
              </View>
            </View>
          </Animated.View>
        )}

        {stepName === "Vibe" && (
          <Animated.View
            key="vibe"
            entering={FadeIn.duration(duration.quick)}
            className="gap-6"
          >
            <View>
              <AppText variant="label" className="mb-2.5">
                Music, pick at least one
              </AppText>
              <View className="flex-row flex-wrap gap-2">
                {MUSIC_GENRES.map((m) => (
                  <Chip
                    key={m.id}
                    label={m.label}
                    icon={m.icon}
                    selected={draft.music.includes(m.id)}
                    onPress={() => set({ music: toggle(draft.music, m.id) })}
                  />
                ))}
              </View>
            </View>

            <Input
              label="Playlist link (optional)"
              placeholder="Spotify / Apple Music URL"
              autoCapitalize="none"
              value={draft.playlistUrl}
              onChangeText={(playlistUrl) => set({ playlistUrl })}
              maxLength={LIMITS.link}
            />

            <View>
              <AppText variant="label" className="mb-2.5">
                Amenities
              </AppText>
              <View className="flex-row flex-wrap gap-2">
                {AMENITIES.map((a) => (
                  <Chip
                    key={a.id}
                    label={a.label}
                    icon={a.icon}
                    selected={draft.amenities.includes(a.id)}
                    onPress={() => set({ amenities: toggle(draft.amenities, a.id) })}
                  />
                ))}
              </View>
            </View>

            <View>
              <AppText variant="label" className="mb-2.5">
                Dress code
              </AppText>
              <View className="flex-row flex-wrap gap-2">
                {DRESS_CODES.map((d) => (
                  <Chip
                    key={d}
                    label={d}
                    selected={draft.dressCode === d}
                    onPress={() => set({ dressCode: draft.dressCode === d ? null : d })}
                  />
                ))}
              </View>
            </View>
          </Animated.View>
        )}

        {stepName === "Where" && (
          <Animated.View
            key="where"
            entering={FadeIn.duration(duration.quick)}
            className="gap-5"
          >
            <AddressSearchField onSelect={chooseAddress} />

            <View className="h-64 overflow-hidden rounded-lg border border-line bg-sunken">
              <OsmMap center={draft.pin ?? coords} pin={draft.pin ?? undefined} onPinChange={placePin} />
              <View
                className="absolute bottom-2 left-2 flex-row items-center gap-1.5 rounded-sm bg-elevated px-3 py-1.5"
                pointerEvents="none"
              >
                <Icon name="place" size={18} />
                <AppText variant="captionMedium" className="text-ink">
                  {draft.pin ? "Tap or drag to move the pin" : "Tap the map where the party is"}
                </AppText>
              </View>
            </View>
            {precise && !draft.pin && (
              <Button
                title="It's where I am now"
                variant="secondary"
                size="sm"
                icon="place"
                onPress={() => placePin(coords)}
              />
            )}
            {draft.pin && !draft.pinChecked && draft.address.trim() !== "" && (
              <View className="gap-3 rounded-lg bg-warning-soft p-4">
                <AppText variant="captionMedium" className="text-ink">
                  You typed the address by hand. Is the pin in the right place? Guests follow it.
                </AppText>
                <Button
                  title="The pin is right"
                  variant="secondary"
                  size="sm"
                  onPress={() => set({ pinChecked: true })}
                />
              </View>
            )}

            <Input
              label="Street address"
              placeholder="Dimitrakopoulou 88, floor 5"
              value={draft.address}
              onChangeText={typeAddress}
              maxLength={LIMITS.address}
              hint={
                draft.hiddenUntilApproved
                  ? "Only guests you approve see this"
                  : "Everyone can see this"
              }
            />
            <View className="flex-row gap-3">
              <Input
                label="Postal code"
                placeholder="11741"
                value={draft.postalCode}
                onChangeText={(postalCode) => set({ postalCode })}
              maxLength={LIMITS.postalCode}
                keyboardType="numbers-and-punctuation"
                containerClassName="flex-1"
              />
              <Input
                label="City"
                placeholder="Athens"
                value={draft.city}
                onChangeText={(city) => set({ city })}
              maxLength={LIMITS.place}
                containerClassName="flex-1"
              />
            </View>
            <Input
              label="Area label"
              placeholder="Koukaki"
              value={draft.areaLabel}
              onChangeText={(areaLabel) => set({ areaLabel })}
              maxLength={LIMITS.place}
              hint="Shown publicly on the map & cards"
            />

            <AnimatedPressable
              accessibilityRole="switch"
              accessibilityLabel="Hide the address until I approve someone"
              accessibilityState={{ checked: draft.hiddenUntilApproved }}
              onPress={() => set({ hiddenUntilApproved: !draft.hiddenUntilApproved })}
              className={cn(
                "flex-row items-center gap-3 rounded-lg border-2 p-4",
                draft.hiddenUntilApproved
                  ? "border-brand bg-brand-soft"
                  : "border-line bg-surface",
              )}
            >
              <Icon name={draft.hiddenUntilApproved ? "door" : "doorOpen"} size={34} play={draft.hiddenUntilApproved} />
              <View className="flex-1">
                <AppText variant="subheading">
                  {draft.hiddenUntilApproved ? "Hidden address" : "Public address"}
                </AppText>
                <AppText variant="caption">
                  {draft.hiddenUntilApproved
                    ? "Guests see only the approximate area until you approve them. Recommended for home parties."
                    : "Everyone can see the exact address before requesting."}
                </AppText>
              </View>
            </AnimatedPressable>
          </Animated.View>
        )}

        {stepName === "Rules" && (
          <Animated.View
            key="rules"
            entering={FadeIn.duration(duration.quick)}
            className="gap-6"
          >
            <View className="flex-row items-center justify-between">
              <View>
                <AppText variant="bodyMedium">Capacity</AppText>
                <AppText variant="caption">Including you</AppText>
              </View>
              <Stepper label="Guests" value={draft.capacity} onChange={(capacity) => set({ capacity })} min={2} max={500} step={5} />
            </View>

            <View>
              <AppText variant="label" className="mb-2.5">
                Age limit
              </AppText>
              <View className="flex-row gap-2">
                {[null, 18, 21, 23, 25].map((age) => (
                  <Chip
                    key={String(age)}
                    label={age ? `${age}+` : "None"}
                    selected={draft.minAge === age}
                    className="flex-1 justify-center px-1"
                    onPress={() => set({ minAge: age })}
                  />
                ))}
              </View>
              {draft.minAge && (
                <AppText variant="caption" className="mt-2">
                  Guests need a birthday on their profile to ask. We can&apos;t check it&apos;s true, so
                  look at IDs at the door.
                </AppText>
              )}
            </View>

            <View>
              <AppText variant="label" className="mb-2.5">
                Who can find it
              </AppText>
              <SegmentedControl
                value={draft.visibility}
                onChange={(v) => set({ visibility: v as EventVisibility })}
                options={[
                  { value: "public", label: "Public" },
                  { value: "private", label: "Private" },
                  { value: "inviteOnly", label: "Invite only" },
                ]}
              />
              <AppText variant="caption" className="mt-2">
                {draft.visibility === "public"
                  ? "Anyone nearby can discover and request."
                  : draft.visibility === "private"
                    ? "Anyone can find the title, cover, time and area. The description, house rules and guest list open once you approve."
                    : "Completely hidden from feeds. You send the invites."}
              </AppText>
            </View>

            <View>
              <AppText variant="label" className="mb-2.5">
                Entry
              </AppText>
              <SegmentedControl
                value={draft.entryType}
                onChange={(v) => set({ entryType: v as "free" | "paid" })}
                options={[
                  { value: "free", label: "Free" },
                  { value: "paid", label: "Paid" },
                ]}
              />
              {draft.entryType === "paid" && (
                <Input
                  label="Price (EUR)"
                  placeholder="10"
                  keyboardType="decimal-pad"
                  value={draft.price}
                  onChangeText={(price) => set({ price })}
                  containerClassName="mt-3"
                  hint="Shown to guests. You collect it yourself at the door"
                />
              )}
            </View>

            <Input
              label="House rules, one per line"
              multiline
              multilineHeight={100}
              value={draft.rulesText}
              onChangeText={(rulesText) => set({ rulesText })}
              maxLength={LIMITS.rules}
            />
          </Animated.View>
        )}
      </ScrollView>

      {/* Bottom bar */}
      <View
        className="border-t border-line bg-app px-5 pt-3"
        style={{ paddingBottom: keyboardOpen ? 10 : Math.max(insets.bottom, 14) }}
      >
        {problem && (
          <AppText variant="caption" className="mb-2 text-center" accessibilityLiveRegion="polite">
            {problem}
          </AppText>
        )}
        <Button
          title={
            step === STEPS.length - 1
              ? publish.busy
                ? "Publishing…"
                : "Publish event"
              : "Continue"
          }
          size="lg"
          fullWidth
          disabled={!!problem}
          loading={publish.busy}
          onPress={() => (step === STEPS.length - 1 ? publish.run() : goTo(step + 1))}
        />
      </View>
      <Sheet visible={confirmLeave} onClose={() => setConfirmLeave(false)}>
        <AppText variant="heading" className="mb-2">
          Keep this draft?
        </AppText>
        <AppText variant="caption" className="mb-6">
          It waits here for the next time you tap +.
        </AppText>
        <View className="gap-3">
          <Button
            title="Keep draft"
            size="lg"
            fullWidth
            onPress={() => {
              keep();
              setConfirmLeave(false);
              goBack();
            }}
          />
          <Button
            title="Discard"
            variant="ghost"
            size="lg"
            fullWidth
            onPress={() => {
              discard();
              setConfirmLeave(false);
              goBack();
            }}
          />
        </View>
      </Sheet>
    </KeyboardSpace>
  );
}
