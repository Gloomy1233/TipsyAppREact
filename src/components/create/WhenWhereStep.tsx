import React, { useState } from "react";
import { View } from "react-native";
import dayjs from "dayjs";
import { Icon } from "@/components/icons/Icon";
import { AddressSearchField } from "@/components/events/AddressSearchField";
import { OsmMap } from "@/components/maps/OsmMap";
import { AnimatedPressable, AppText, Button, Input, PickField, Stepper } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import type { useEventDraft } from "@/hooks/useEventDraft";
import { AppError } from "@/services/errors";
import { useLocationStore } from "@/store/locationStore";
import { cn } from "@/utils/cn";
import { LIMITS } from "@/utils/eventDraft";
import type { StepProps } from "./Question";

type Props = StepProps &
  Pick<ReturnType<typeof useEventDraft>, "typeAddress" | "chooseAddress" | "placePin"> & { now: number };

/** The night and the door. The address fields only show once there is something to put in them. */
export function WhenWhereStep({ draft, set, now, typeAddress, chooseAddress, placePin }: Props) {
  const coords = useLocationStore((s) => s.coords);
  const [byHand, setByHand] = useState(false);
  const fields = byHand || !!draft.pin || draft.address !== "";
  const end = dayjs(draft.startsAt).add(draft.durationH, "hour");
  const nextDay = !end.isSame(draft.startsAt, "day");

  const here = useAction(
    async () => {
      const { request } = useLocationStore.getState();
      if (!(await request()))
        throw new AppError("Tipsy can't see where you are. Search the address, or tap the map.");
      await placePin(useLocationStore.getState().coords);
    },
    { title: "Couldn't find you" },
  );

  return (
    <>
      <View className="gap-3">
        <View className="flex-row gap-3">
          <PickField
            label="Day"
            mode="date"
            value={draft.startsAt}
            onChange={(startsAt) => set({ startsAt })}
            className="flex-[3]"
          />
          <PickField
            label="Doors open"
            mode="time"
            value={draft.startsAt}
            onChange={(startsAt) => set({ startsAt })}
            className="flex-[2]"
          />
        </View>
        {draft.startsAt <= now ? (
          <View className="flex-row items-center gap-3 rounded-md bg-warning-soft px-4 py-3">
            <AppText variant="captionMedium" className="flex-1 text-ink">
              That time has already passed.
            </AppText>
            <Button
              title="Tomorrow"
              variant="secondary"
              size="sm"
              onPress={() => {
                const was = dayjs(draft.startsAt);
                const day = dayjs().add(1, "day").second(0).millisecond(0);
                set({ startsAt: day.hour(was.hour()).minute(was.minute()).valueOf() });
              }}
            />
          </View>
        ) : null}
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          <View className="shrink">
            <AppText variant="bodyMedium">
              {draft.durationH} {draft.durationH === 1 ? "hour" : "hours"}
            </AppText>
            <AppText variant="caption" accessibilityLiveRegion="polite">
              Until {end.format("HH:mm")}
              {nextDay ? `, ${end.format("dddd")}` : ""}
            </AppText>
          </View>
          <Stepper
            label="Hours"
            value={draft.durationH}
            onChange={(durationH) => set({ durationH })}
            min={1}
            max={24}
          />
        </View>
      </View>

      <View className="gap-3">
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
        {draft.pin ? null : (
          <View className="flex-row flex-wrap gap-2">
            <Button
              title="It's where I am now"
              variant="secondary"
              size="sm"
              icon="place"
              loading={here.busy}
              onPress={() => here.run()}
            />
            {fields ? null : (
              <Button title="Type it myself" variant="ghost" size="sm" onPress={() => setByHand(true)} />
            )}
          </View>
        )}
        {draft.pin && !draft.pinChecked && draft.address.trim() !== "" ? (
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
        ) : null}
      </View>

      {fields ? (
        <View className="gap-5">
          <Input
            label="Street address"
            placeholder="Dimitrakopoulou 88, floor 5"
            value={draft.address}
            onChangeText={typeAddress}
            maxLength={LIMITS.address}
            hint={draft.hiddenUntilApproved ? "Only guests you let in see this" : "Everyone can see this"}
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
            label="Area"
            placeholder="Koukaki"
            value={draft.areaLabel}
            onChangeText={(areaLabel) => set({ areaLabel })}
            maxLength={LIMITS.place}
            hint="Everyone sees this one, on the map and on your card"
          />
        </View>
      ) : null}

      <AnimatedPressable
        accessibilityRole="switch"
        accessibilityLabel="Hide the address until I let someone in"
        accessibilityState={{ checked: draft.hiddenUntilApproved }}
        onPress={() => set({ hiddenUntilApproved: !draft.hiddenUntilApproved })}
        className={cn(
          "flex-row items-center gap-3 rounded-lg border-2 p-4",
          draft.hiddenUntilApproved ? "border-brand bg-brand-soft" : "border-line bg-surface",
        )}
      >
        <Icon
          name={draft.hiddenUntilApproved ? "door" : "doorOpen"}
          size={34}
          play={draft.hiddenUntilApproved}
        />
        <View className="flex-1">
          <AppText variant="subheading">
            {draft.hiddenUntilApproved ? "Hidden address" : "Public address"}
          </AppText>
          <AppText variant="caption">
            {draft.hiddenUntilApproved
              ? "People see the rough area until you let them in. Best for a party at home. Tap to show it to everyone."
              : "Everyone sees the exact address, also before they ask. Tap to hide it."}
          </AppText>
        </View>
      </AnimatedPressable>
    </>
  );
}
