import React from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AppText } from "@/components/ui";
import { useNow } from "@/hooks/useNow";
import { cn } from "@/utils/cn";
import { dayAndTime } from "@/utils/datetime";
import { addressOpens, openAddress, type AddressOpens } from "@/utils/eventDraft";
import { keyLocksAt, opensWhen } from "@/utils/night";
import { Choices, type Choice } from "./Choices";
import { Question, type StepProps } from "./Question";
import { copy } from "@/copy";

const words = copy.addressChoice;

const CHOICES: Choice<AddressOpens>[] = [
  { value: "onTheDay", icon: "key", title: words.onTheDay, how: words.onTheDayHow, tip: words.bestForAHome },
  { value: "afterYes", icon: "doorOpen", title: words.afterYes, how: words.afterYesHow },
  { value: "public", icon: "show", title: words.everyone, how: words.everyoneHow },
];

/** One moment in a guest's week, and whether they have the street by then. */
function Moment({ when, sees, open, last = false }: { when: string; sees: string; open: boolean; last?: boolean }) {
  return (
    <View className="flex-row gap-3">
      <View className="items-center">
        <View className={cn("h-8 w-8 items-center justify-center rounded-full", open ? "bg-success" : "bg-sunken")}>
          <Icon name={open ? "place" : "lock"} size={17} onPaint={open} paint={null} />
        </View>
        {last ? null : <View className="my-1 w-[2px] flex-1 rounded-full bg-line-strong" />}
      </View>
      <View className={cn("flex-1", !last && "pb-3.5")}>
        <AppText variant="caption">{when}</AppText>
        <AppText variant="bodyMedium">{sees}</AppText>
      </View>
    </View>
  );
}

/** Who sees the street, and when. Shows what the choice means with this party's own day and hours. */
export function AddressChoice({ draft, set }: StepProps) {
  // The clock of the wizard stands still while an old party is edited. This one is for reading.
  const now = useNow();
  const chosen = addressOpens(draft);
  const times = {
    startsAt: draft.startsAt,
    endsAt: draft.startsAt + draft.durationH * 3600_000,
    keyHour: draft.keyHour,
    // The hours above are on this phone's clock too.
    timezone: "",
  };
  const from = opensWhen(times, now);
  const area = draft.areaLabel.trim();
  const onlyArea = area ? words.onlyTheArea(area) : words.onlyTheNeighbourhood;
  return (
    <Question title={words.whoSeesYourAddress} note={chosen === "public" ? undefined : words.someoneCanStillWrite}>
      <Choices options={CHOICES} value={chosen} onChange={(how) => set(openAddress(how))} />
      <View className="rounded-lg bg-sunken p-4" accessibilityLiveRegion="polite">
        <AppText variant="captionMedium" className="mb-3 text-ink">
          {words.whatPeopleSee}
        </AppText>
        {chosen === "public" ? (
          <Moment when={words.anyone} sees={words.theWholeAddress} open last />
        ) : (
          <>
            <Moment when={words.beforeYouLetThemIn} sees={onlyArea} open={false} />
            {chosen === "afterYes" ? (
              <Moment when={words.onceYouLetThemIn} sees={words.theWholeAddress} open />
            ) : (
              <>
                <Moment when={words.onceYouLetThemIn} sees={from ? words.stillOnlyThe(from) : words.askedRightAway} open={false} />
                <Moment when={from ? words.onTheDayItself : words.whenTheySayYes} sees={words.theWholeAddressOnceTheySay} open />
              </>
            )}
            <Moment when={words.afterTheParty} sees={words.hiddenAgain(dayAndTime(keyLocksAt(times)))} open={false} last />
          </>
        )}
      </View>
    </Question>
  );
}
