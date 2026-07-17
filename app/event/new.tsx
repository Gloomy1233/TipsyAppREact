import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import Animated, { FadeInRight, FadeOutLeft } from "react-native-reanimated";
import {
  Camera,
  ChevronLeft,
  Eye,
  ImagePlus,
  Lock,
  MapPin,
  X,
} from "lucide-react-native";
import dayjs from "dayjs";
import {
  AMENITIES,
  DRESS_CODES,
  EVENT_CATEGORIES,
  MUSIC_GENRES,
} from "@/constants/events";
import type {
  Amenity,
  EventCategory,
  EventVisibility,
  GeoPointLite,
  MusicGenre,
} from "@/types/models";
import { useCreateEvent } from "@/hooks/useEvents";
import { useLocationStore } from "@/store/locationStore";
import { pickFromLibrary } from "@/hooks/useMediaPicker";
import { AddressSearchField } from "@/components/events/AddressSearchField";
import { OsmMap } from "@/components/maps/OsmMap";
import { reverseGeocode } from "@/utils/geocoding";
import { useTheme } from "@/theme/ThemeProvider";
import {
  AnimatedPressable,
  AppText,
  Button,
  Chip,
  IconButton,
  Input,
  SegmentedControl,
  Stepper,
  useToast,
} from "@/components/ui";
import { cn } from "@/utils/cn";

const STEPS = ["Basics", "Vibe", "Where", "Rules"] as const;
type StepName = (typeof STEPS)[number];

export default function CreateEvent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const toast = useToast();
  const myCoords = useLocationStore((s) => s.coords);
  const createEvent = useCreateEvent();

  const [step, setStep] = useState(0);

  // -- Basics
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<EventCategory>("house");
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState(() =>
    dayjs().add(2, "day").hour(21).minute(0).second(0).millisecond(0).valueOf(),
  );
  const [durationH, setDurationH] = useState(5);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  // -- Vibe
  const [music, setMusic] = useState<MusicGenre[]>([]);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [dressCode, setDressCode] = useState<string | null>(null);
  const [playlistUrl, setPlaylistUrl] = useState("");

  // -- Where
  const [address, setAddress] = useState("");
  const [areaLabel, setAreaLabel] = useState("");
  const [city, setCity] = useState("Athens");
  const [postalCode, setPostalCode] = useState("");
  const [pin, setPin] = useState(myCoords);
  const [hiddenUntilApproved, setHiddenUntilApproved] = useState(true);
  const [mapPreview, setMapPreview] = useState("");
  const reverseAbort = useRef<AbortController | null>(null);
  const skipNextReverse = useRef(false);

  // -- Rules & access
  const [capacity, setCapacity] = useState(30);
  const [minAge, setMinAge] = useState<number | null>(18);
  const [visibility, setVisibility] = useState<EventVisibility>("public");
  const [entryType, setEntryType] = useState<"free" | "paid">("free");
  const [price, setPrice] = useState("10");
  const [rulesText, setRulesText] = useState(
    "Respect the space\nNo photos without consent",
  );

  const stepValid = useMemo(() => {
    switch (STEPS[step]) {
      case "Basics":
        return title.trim().length >= 4 && description.trim().length >= 20;
      case "Vibe":
        return music.length > 0;
      case "Where":
        return (
          address.trim().length > 5 &&
          areaLabel.trim().length >= 2 &&
          city.trim().length >= 2
        );
      case "Rules":
        return capacity >= 2;
      default:
        return false;
    }
  }, [step, title, description, music, address, areaLabel, city, capacity]);

  const applyPin = (coords: GeoPointLite, opts?: { reverse?: boolean }) => {
    setPin(coords);
    if (opts?.reverse === false) {
      skipNextReverse.current = true;
      return;
    }
    reverseAbort.current?.abort();
    const ctrl = new AbortController();
    reverseAbort.current = ctrl;
    reverseGeocode(coords, ctrl.signal)
      .then((hit) => {
        if (!hit || ctrl.signal.aborted) return;
        if (hit.address) setAddress(hit.address);
        if (hit.city) setCity(hit.city);
        if (hit.postalCode) setPostalCode(hit.postalCode);
        if (hit.areaLabel) setAreaLabel(hit.areaLabel);
        setMapPreview(hit.label);
      })
      .catch(() => {
        /* keep manual fields */
      });
  };

  useEffect(() => {
    if (skipNextReverse.current) {
      skipNextReverse.current = false;
      return;
    }
    // Initial reverse for the default pin once.
    applyPin(pin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickCover = async () => {
    const picked = await pickFromLibrary({ aspect: [16, 10] });
    if (picked) setCoverUri(picked.uri);
  };

  const submit = async () => {
    try {
      const id = await createEvent.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        category,
        coverUrl: coverUri,
        startsAt,
        endsAt: startsAt + durationH * 3600_000,
        capacity,
        minAge,
        rules: rulesText
          .split("\n")
          .map((r) => r.trim())
          .filter(Boolean),
        amenities,
        music,
        playlistUrl: playlistUrl.trim() || null,
        dressCode,
        entry: {
          type: entryType,
          price: entryType === "paid" ? Math.round(Number(price || "0") * 100) : null,
          currency: "EUR",
        },
        visibility,
        exactLocation: pin,
        address: address.trim(),
        city: city.trim(),
        postalCode: postalCode.trim(),
        areaLabel: areaLabel.trim(),
        hiddenUntilApproved,
        tags: [],
      });
      toast.show("success", "Event is live 🎉", "Guests nearby can now find it.");
      router.replace(`/event/${id}`);
    } catch (e) {
      toast.show("error", "Couldn't create event", (e as Error).message);
    }
  };

  const stepName: StepName = STEPS[step];

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-app"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Header */}
      <View
        className="flex-row items-center gap-3 px-5 pb-3"
        style={{ paddingTop: insets.top + 6 }}
      >
        <IconButton
          onPress={() => (step === 0 ? router.back() : setStep((s) => s - 1))}
        >
          {step === 0 ? (
            <X size={20} color={palette.ink} />
          ) : (
            <ChevronLeft size={20} color={palette.ink} />
          )}
        </IconButton>
        <View className="flex-1">
          <AppText variant="heading">New event</AppText>
          <AppText variant="micro">
            Step {step + 1} of {STEPS.length} · {stepName}
          </AppText>
        </View>
      </View>

      {/* Progress */}
      <View className="flex-row gap-1.5 px-5 pb-4">
        {STEPS.map((s, i) => (
          <View
            key={s}
            className={cn(
              "h-1 flex-1 rounded-full",
              i <= step ? "bg-brand" : "bg-sunken",
            )}
          />
        ))}
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-5 pb-40"
      >
        {stepName === "Basics" && (
          <Animated.View
            key="basics"
            entering={FadeInRight.springify().damping(18)}
            exiting={FadeOutLeft.duration(120)}
            className="gap-5"
          >
            {/* Cover */}
            <AnimatedPressable
              onPress={pickCover}
              className="h-48 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-line-strong bg-surface"
            >
              {coverUri ? (
                <>
                  <Image
                    source={{ uri: coverUri }}
                    style={{ width: "100%", height: "100%" }}
                    contentFit="cover"
                  />
                  <View className="absolute bottom-2 right-2 rounded-full bg-black/55 p-2">
                    <Camera size={16} color="#FFF" />
                  </View>
                </>
              ) : (
                <View className="items-center gap-2">
                  <ImagePlus size={28} color={palette.inkFaint} />
                  <AppText variant="captionMedium">Add a cover photo</AppText>
                  <AppText variant="micro">Parties with covers get 3× more requests</AppText>
                </View>
              )}
            </AnimatedPressable>

            <Input
              label="Title"
              placeholder="Neon Nights: Balcony Edition"
              value={title}
              onChangeText={setTitle}
              maxLength={60}
            />
            <Input
              label="Description"
              placeholder="What should guests expect? Vibe, plan, what to bring…"
              multiline
              multilineHeight={120}
              value={description}
              onChangeText={setDescription}
              hint={`${description.trim().length}/20 characters minimum`}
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
                    emoji={c.emoji}
                    selected={category === c.id}
                    onPress={() => setCategory(c.id)}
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
                  className="flex-1 rounded-md border border-line bg-sunken px-4 py-3.5"
                  onPress={() => setShowDatePicker(true)}
                >
                  <AppText variant="micro">Date</AppText>
                  <AppText variant="bodyMedium">
                    {dayjs(startsAt).format("ddd, D MMM YYYY")}
                  </AppText>
                </AnimatedPressable>
                <AnimatedPressable
                  className="flex-1 rounded-md border border-line bg-sunken px-4 py-3.5"
                  onPress={() => setShowTimePicker(true)}
                >
                  <AppText variant="micro">Doors open</AppText>
                  <AppText variant="bodyMedium">
                    {dayjs(startsAt).format("HH:mm")}
                  </AppText>
                </AnimatedPressable>
              </View>
              {showDatePicker && (
                <DateTimePicker
                  value={new Date(startsAt)}
                  mode="date"
                  minimumDate={new Date()}
                  onChange={(_, date) => {
                    setShowDatePicker(Platform.OS === "ios");
                    if (date) {
                      const d = dayjs(startsAt);
                      setStartsAt(
                        dayjs(date).hour(d.hour()).minute(d.minute()).valueOf(),
                      );
                    }
                  }}
                />
              )}
              {showTimePicker && (
                <DateTimePicker
                  value={new Date(startsAt)}
                  mode="time"
                  is24Hour
                  onChange={(_, date) => {
                    setShowTimePicker(Platform.OS === "ios");
                    if (date) setStartsAt(date.getTime());
                  }}
                />
              )}
              <View className="mt-3 flex-row items-center justify-between">
                <AppText variant="bodyMedium">Duration</AppText>
                <View className="flex-row items-center gap-3">
                  <Stepper value={durationH} onChange={setDurationH} min={1} max={24} />
                  <AppText variant="caption">hours</AppText>
                </View>
              </View>
            </View>
          </Animated.View>
        )}

        {stepName === "Vibe" && (
          <Animated.View
            key="vibe"
            entering={FadeInRight.springify().damping(18)}
            exiting={FadeOutLeft.duration(120)}
            className="gap-6"
          >
            <View>
              <AppText variant="label" className="mb-2.5">
                Music · pick at least one
              </AppText>
              <View className="flex-row flex-wrap gap-2">
                {MUSIC_GENRES.map((m) => (
                  <Chip
                    key={m.id}
                    label={m.label}
                    emoji={m.emoji}
                    selected={music.includes(m.id)}
                    onPress={() =>
                      setMusic((prev) =>
                        prev.includes(m.id)
                          ? prev.filter((x) => x !== m.id)
                          : [...prev, m.id],
                      )
                    }
                  />
                ))}
              </View>
            </View>

            <Input
              label="Playlist link (optional)"
              placeholder="Spotify / Apple Music URL"
              autoCapitalize="none"
              value={playlistUrl}
              onChangeText={setPlaylistUrl}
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
                    emoji={a.emoji}
                    selected={amenities.includes(a.id)}
                    onPress={() =>
                      setAmenities((prev) =>
                        prev.includes(a.id)
                          ? prev.filter((x) => x !== a.id)
                          : [...prev, a.id],
                      )
                    }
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
                    selected={dressCode === d}
                    onPress={() => setDressCode(dressCode === d ? null : d)}
                  />
                ))}
              </View>
            </View>
          </Animated.View>
        )}

        {stepName === "Where" && (
          <Animated.View
            key="where"
            entering={FadeInRight.springify().damping(18)}
            exiting={FadeOutLeft.duration(120)}
            className="gap-5"
          >
            <AddressSearchField
              near={pin}
              onSelect={(hit) => {
                skipNextReverse.current = true;
                setAddress(hit.address);
                setCity(hit.city);
                setPostalCode(hit.postalCode);
                if (hit.areaLabel) setAreaLabel(hit.areaLabel);
                setMapPreview(hit.label);
                applyPin(
                  { latitude: hit.latitude, longitude: hit.longitude },
                  { reverse: false },
                );
              }}
            />

            <View className="h-64 overflow-hidden rounded-xl border border-line bg-sunken">
              <OsmMap
                center={pin}
                pin={pin}
                onPinChange={(coords) => applyPin(coords)}
              />
              <View className="absolute bottom-2 left-2 right-2 gap-1" pointerEvents="none">
                <View className="flex-row items-center gap-1.5 self-start rounded-full bg-black/65 px-3 py-1.5">
                  <MapPin size={12} color="#FFF" />
                  <AppText variant="micro" className="text-white">
                    Free map · tap or drag the pin
                  </AppText>
                </View>
                {mapPreview ? (
                  <View className="rounded-lg bg-black/70 px-3 py-2">
                    <AppText variant="micro" className="text-white" numberOfLines={2}>
                      {mapPreview}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </View>

            <Input
              label="Street address"
              placeholder="Dimitrakopoulou 88, floor 5"
              value={address}
              onChangeText={setAddress}
              hint="Only approved guests ever see this — editable by hand too"
            />
            <View className="flex-row gap-3">
              <Input
                label="Postal code"
                placeholder="11741"
                value={postalCode}
                onChangeText={setPostalCode}
                keyboardType="numbers-and-punctuation"
                containerClassName="flex-1"
              />
              <Input
                label="City"
                placeholder="Athens"
                value={city}
                onChangeText={setCity}
                containerClassName="flex-1"
              />
            </View>
            <Input
              label="Area label"
              placeholder="Koukaki"
              value={areaLabel}
              onChangeText={setAreaLabel}
              hint="Shown publicly on the map & cards"
            />

            <AnimatedPressable
              onPress={() => setHiddenUntilApproved((v) => !v)}
              className={cn(
                "flex-row items-center gap-3 rounded-lg border-2 p-4",
                hiddenUntilApproved
                  ? "border-brand bg-brand-soft"
                  : "border-line bg-surface",
              )}
            >
              <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-soft">
                {hiddenUntilApproved ? (
                  <Lock size={19} color={palette.brand} />
                ) : (
                  <Eye size={19} color={palette.inkDim} />
                )}
              </View>
              <View className="flex-1">
                <AppText variant="subheading">
                  {hiddenUntilApproved ? "Hidden address" : "Public address"}
                </AppText>
                <AppText variant="caption">
                  {hiddenUntilApproved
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
            entering={FadeInRight.springify().damping(18)}
            exiting={FadeOutLeft.duration(120)}
            className="gap-6"
          >
            <View className="flex-row items-center justify-between">
              <View>
                <AppText variant="bodyMedium">Capacity</AppText>
                <AppText variant="caption">Including you</AppText>
              </View>
              <Stepper value={capacity} onChange={setCapacity} min={2} max={500} step={5} />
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
                    selected={minAge === age}
                    onPress={() => setMinAge(age)}
                  />
                ))}
              </View>
            </View>

            <View>
              <AppText variant="label" className="mb-2.5">
                Who can find it
              </AppText>
              <SegmentedControl
                value={visibility}
                onChange={(v) => setVisibility(v as EventVisibility)}
                options={[
                  { value: "public", label: "Public" },
                  { value: "private", label: "Private" },
                  { value: "inviteOnly", label: "Invite only" },
                ]}
              />
              <AppText variant="micro" className="mt-2">
                {visibility === "public"
                  ? "Anyone nearby can discover and request."
                  : visibility === "private"
                    ? "Discoverable, but details stay minimal until approved."
                    : "Completely hidden from feeds — you send the invites."}
              </AppText>
            </View>

            <View>
              <AppText variant="label" className="mb-2.5">
                Entry
              </AppText>
              <SegmentedControl
                value={entryType}
                onChange={(v) => setEntryType(v as "free" | "paid")}
                options={[
                  { value: "free", label: "Free" },
                  { value: "paid", label: "Paid" },
                ]}
              />
              {entryType === "paid" && (
                <Input
                  label="Price (EUR)"
                  placeholder="10"
                  keyboardType="decimal-pad"
                  value={price}
                  onChangeText={setPrice}
                  containerClassName="mt-3"
                  hint="Payments launch soon — shown as info for now"
                />
              )}
            </View>

            <Input
              label="House rules · one per line"
              multiline
              multilineHeight={100}
              value={rulesText}
              onChangeText={setRulesText}
            />
          </Animated.View>
        )}
      </ScrollView>

      {/* Bottom bar */}
      <View
        className="absolute inset-x-0 bottom-0 border-t border-line bg-app px-5 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 14) }}
      >
        <Button
          title={
            step === STEPS.length - 1
              ? createEvent.isPending
                ? "Publishing…"
                : "Publish event 🎉"
              : "Continue"
          }
          size="lg"
          fullWidth
          disabled={!stepValid}
          loading={createEvent.isPending}
          onPress={() => {
            if (step === STEPS.length - 1) {
              submit();
              return;
            }
            // Avoid Android DateTimePicker dialog + unmount crashes on EAS builds
            setShowDatePicker(false);
            setShowTimePicker(false);
            setStep((s) => s + 1);
          }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
