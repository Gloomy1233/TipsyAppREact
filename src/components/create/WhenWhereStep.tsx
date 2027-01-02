import React, { useEffect, useState } from "react";
import { View } from "react-native";
import dayjs from "dayjs";
import { Icon } from "@/components/icons/Icon";
import { AddressSearchField } from "@/components/events/AddressSearchField";
import { OsmMap } from "@/components/maps/OsmMap";
import { AppText, Button, Fold, Input, PickField, Stepper } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import type { useEventDraft } from "@/hooks/useEventDraft";
import { AppError } from "@/services/errors";
import { useLocationStore } from "@/store/locationStore";
import { cleanEntry, LIMITS, NO_ENTRY } from "@/utils/eventDraft";
import { AddressChoice } from "./AddressChoice";
import { EntryFields } from "@/components/door/EntryFields";
import type { StepProps } from "./Question";
import { copy } from "@/copy";

type Props = StepProps &
  Pick<ReturnType<typeof useEventDraft>, "typeAddress" | "chooseAddress" | "placePin"> & {
    now: number;
    /** How people get in, for a party that has its own way to save it. */
    entry?: React.ReactNode;
  };

/** Longer than the map usually needs to name a street. */
const LOOKUP_MS = 4000;

/** The night and the door. Found on the map, an address is one line. Its fields only show when something is missing in them. */
export function WhenWhereStep({ draft, set, now, typeAddress, chooseAddress, placePin, entry }: Props) {
  const coords = useLocationStore((s) => s.coords);
  const [byHand, setByHand] = useState(draft.addressTyped);
  const started = !!draft.pin || draft.address !== "";
  const complete = !!draft.pin && draft.pinChecked && draft.address.trim().length > 5 && draft.city.trim().length > 1 && draft.areaLabel.trim().length > 1;
  // The map takes a moment to find the street. What is still missing then has to be typed.
  useEffect(() => {
    if (!started || complete) return;
    const timer = setTimeout(() => setByHand(true), LOOKUP_MS);
    return () => clearTimeout(timer);
  }, [started, complete]);
  const entryNow = cleanEntry(draft.entry ?? NO_ENTRY);
  const end = dayjs(draft.startsAt).add(draft.durationH, "hour");
  const nextDay = !end.isSame(draft.startsAt, "day");

  const here = useAction(
    async () => {
      const { request } = useLocationStore.getState();
      if (!(await request()))
        throw new AppError(copy.whenWhereStep.tipsyCantSeeWhere);
      const { coords: spot, atTheDoor } = useLocationStore.getState();
      // The map has moved there. A pin would name a street that isn't theirs.
      if (!atTheDoor) throw new AppError(copy.whenWhereStep.onlyRoughly);
      await placePin(spot);
    },
    { title: copy.whenWhereStep.couldntFindYou },
  );

  return (
    <>
      <View className="gap-3">
        <View className="flex-row gap-3">
          <PickField
            label={copy.common.day}
            mode="date"
            value={draft.startsAt}
            onChange={(startsAt) => set({ startsAt })}
            className="flex-[5]"
          />
          <PickField
            label={copy.whenWhereStep.doorsOpen}
            mode="time"
            value={draft.startsAt}
            onChange={(startsAt) => set({ startsAt })}
            className="flex-[4]"
          />
        </View>
        {draft.startsAt <= now ? (
          <View className="flex-row items-center gap-3 rounded-md bg-warning-soft px-4 py-3">
            <AppText variant="captionMedium" className="flex-1 text-ink">
              {copy.whenWhereStep.thatTimeHasAlready}
            </AppText>
            <Button
              title={copy.whenWhereStep.tomorrow}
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
              {draft.durationH} {draft.durationH === 1 ? copy.whenWhereStep.hour : copy.whenWhereStep.hours}
            </AppText>
            <AppText variant="caption" accessibilityLiveRegion="polite">
              {copy.whenWhereStep.untilNextday(end.format("HH:mm"), nextDay, end.format("dddd"))}
            </AppText>
          </View>
          <Stepper
            label={copy.whenWhereStep.hoursLabel}
            value={draft.durationH}
            onChange={(durationH) => set({ durationH })}
            min={1}
            max={Math.max(24, draft.durationH)}
          />
        </View>
      </View>

      <View className="gap-3">
        <AddressSearchField
          onSelect={(hit) => {
            setByHand(false);
            chooseAddress(hit);
          }}
        />
        <View className="h-64 overflow-hidden rounded-lg border border-edge bg-sunken">
          <OsmMap center={draft.pin ?? coords} pin={draft.pin ?? undefined} onPinChange={placePin} />
          <View
            className="absolute bottom-2 left-2 flex-row items-center gap-1.5 rounded-sm bg-elevated px-3 py-1.5"
            pointerEvents="none"
          >
            <Icon name="place" size={18} />
            <AppText variant="captionMedium" className="text-ink">
              {draft.pin ? copy.whenWhereStep.tapOrDragTo : copy.whenWhereStep.tapTheMapWhere}
            </AppText>
          </View>
        </View>
        {draft.pin ? null : (
          <View className="flex-row flex-wrap gap-2">
            <Button
              title={copy.whenWhereStep.itsWhereIAm}
              variant="secondary"
              size="sm"
              icon="place"
              loading={here.busy}
              onPress={() => here.run()}
            />
            {started || byHand ? null : (
              <Button title={copy.whenWhereStep.typeItMyself} variant="ghost" size="sm" onPress={() => setByHand(true)} />
            )}
          </View>
        )}
        {draft.pin && !draft.pinChecked && draft.address.trim() !== "" ? (
          <View className="gap-3 rounded-lg bg-warning-soft p-4">
            <AppText variant="captionMedium" className="text-ink">
              {copy.whenWhereStep.youTypedTheAddress}
            </AppText>
            <Button
              title={copy.whenWhereStep.thePinIsRight}
              variant="secondary"
              size="sm"
              onPress={() => set({ pinChecked: true })}
            />
          </View>
        ) : null}
      </View>

      {complete && !byHand ? (
        <View className="flex-row items-center gap-3.5 rounded-lg border border-edge bg-surface p-4">
          <Icon name="place" size={26} />
          <View className="flex-1">
            <AppText variant="bodyMedium">{draft.address}</AppText>
            <AppText variant="caption">{[draft.postalCode, draft.city].filter(Boolean).join(" ")}</AppText>
            <AppText variant="caption">{copy.whenWhereStep.othersOnlySee(draft.areaLabel)}</AppText>
          </View>
          <Button title={copy.whenWhereStep.change} variant="ghost" size="sm" onPress={() => setByHand(true)} />
        </View>
      ) : byHand ? (
        <View className="gap-5">
          <Input
            label={copy.whenWhereStep.streetAddress}
            placeholder={copy.whenWhereStep.dimitrakopoulou88Floor5}
            value={draft.address}
            onChangeText={typeAddress}
            maxLength={LIMITS.address}
            hint={draft.hiddenUntilApproved ? copy.whenWhereStep.onlyGuestsYouLet : copy.whenWhereStep.everyoneCanSeeThis}
          />
          <View className="flex-row gap-3">
            <Input
              label={copy.whenWhereStep.postalCode}
              placeholder="11741"
              value={draft.postalCode}
              onChangeText={(postalCode) => set({ postalCode })}
              maxLength={LIMITS.postalCode}
              keyboardType="numbers-and-punctuation"
              containerClassName="flex-1"
            />
            <Input
              label={copy.whenWhereStep.city}
              placeholder={copy.whenWhereStep.athens}
              value={draft.city}
              onChangeText={(city) => set({ city })}
              maxLength={LIMITS.place}
              containerClassName="flex-1"
            />
          </View>
          <Input
            label={copy.whenWhereStep.area}
            placeholder={copy.whenWhereStep.koukaki}
            value={draft.areaLabel}
            onChangeText={(areaLabel) => set({ areaLabel })}
            maxLength={LIMITS.place}
            hint={copy.whenWhereStep.everyoneSeesThisOne}
          />
        </View>
      ) : null}

      <AddressChoice draft={draft} set={set} />

      {entry ?? (
        <Fold
          icon="bell"
          title={copy.atTheDoor.howDoPeopleGetIn}
          summary={entryNow ? Object.values(entryNow).filter(Boolean).join(", ") : copy.atTheDoor.optionalBell}
        >
          <AppText variant="caption">{copy.atTheDoor.onlyWithTheAddress}</AppText>
          <EntryFields value={draft.entry ?? NO_ENTRY} onChange={(next) => set({ entry: next })} />
        </Fold>
      )}
    </>
  );
}
