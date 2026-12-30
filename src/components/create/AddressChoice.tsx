import React from "react";
import { View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { AnimatedPressable, AppText } from "@/components/ui";
import { useNow } from "@/hooks/useNow";
import { cn } from "@/utils/cn";
import { dayAndTime } from "@/utils/datetime";
import { addressOpens, openAddress, type AddressOpens } from "@/utils/eventDraft";
import { keyLocksAt, opensWhen } from "@/utils/night";
import { Question, type StepProps } from "./Question";
import { copy } from "@/copy";

const words = copy.keyHour;

const CHOICES: { value: AddressOpens; icon: IconName; title: string; how: string }[] = [
  { value: "onTheDay", icon: "key", title: words.onTheDay, how: words.onTheDayHow },
  { value: "afterYes", icon: "doorOpen", title: words.afterYes, how: words.afterYesHow },
  { value: "public", icon: "show", title: words.everyone, how: words.everyoneHow },
];

/** When the street opens. Says it with this party's own day and hours. */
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
  const lock = dayAndTime(keyLocksAt(times));
  return (
    <Question title={words.whenGuestsSee}>
      <View accessibilityRole="radiogroup" className="gap-2.5">
        {CHOICES.map(({ value, icon, title, how }) => {
          const on = value === chosen;
          return (
            <AnimatedPressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={`${title}. ${how}`}
              accessibilityState={{ checked: on }}
              onPress={() => {
                if (!on) set(openAddress(value));
              }}
              className={cn(
                "flex-row items-center gap-3.5 rounded-lg border-2 px-4 py-3",
                on ? "border-brand bg-brand-soft" : "border-line bg-surface",
              )}
            >
              <Icon name={icon} size={30} play={on} />
              <View className="flex-1">
                <AppText variant="subheading">{title}</AppText>
                <AppText variant="caption">{how}</AppText>
              </View>
              {on ? <Icon name="check" size={22} /> : null}
            </AnimatedPressable>
          );
        })}
      </View>
      {chosen === "onTheDay" ? (
        <View className="gap-1" accessibilityLiveRegion="polite">
          <AppText variant="bodyMedium">
            {from ? words.guestsSeeYourStreet(from, lock) : words.opensRightAway(lock)}
          </AppText>
          <AppText variant="caption">{words.someoneCanStillWrite}</AppText>
        </View>
      ) : null}
    </Question>
  );
}
