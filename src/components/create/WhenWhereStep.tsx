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
import { copy } from "@/copy";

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
        throw new AppError(copy.whenWhereStep.tipsyCantSeeWhere);
      await placePin(useLocationStore.getState().coords);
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
            className="flex-[3]"
          />
          <PickField
            label={copy.whenWhereStep.doorsOpen}
            mode="time"
            value={draft.startsAt}
            onChange={(startsAt) => set({ startsAt })}
            className="flex-[2]"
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
        <AddressSearchField onSelect={chooseAddress} />
        <View className="h-64 overflow-hidden rounded-lg border border-line bg-sunken">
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
            {fields ? null : (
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

      {fields ? (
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

      <AnimatedPressable
        accessibilityRole="switch"
        accessibilityLabel={copy.whenWhereStep.hideTheAddressUntil}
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
            {draft.hiddenUntilApproved ? copy.whenWhereStep.hiddenAddress : copy.whenWhereStep.publicAddress}
          </AppText>
          <AppText variant="caption">
            {draft.hiddenUntilApproved
              ? copy.whenWhereStep.peopleSeeTheRough
              : copy.whenWhereStep.everyoneSeesTheExact}
          </AppText>
        </View>
      </AnimatedPressable>
    </>
  );
}
