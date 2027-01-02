import React from "react";
import { View } from "react-native";
import { AppText, Chip, Fold, Input, SegmentedControl, Stepper } from "@/components/ui";
import type { EventVisibility } from "@/types/models";
import { JobsFold } from "@/components/jobs/JobsFold";
import { Choices, Steps, type Choice } from "./Choices";
import { Question, type StepProps } from "./Question";
import { MIN_AGE } from "@/utils/age";
import { parsePrice } from "@/utils/eventDraft";
import { formatPrice } from "@/utils/format";
import { copy } from "@/copy";

const words = copy.guestsStep;
const SIZES = [10, 20, 30, 50, 100];
const AGES = [MIN_AGE, 21, 23, 25];

const WAYS_IN: Choice<EventVisibility>[] = [
  { value: "public", icon: "show", title: words.anyoneCanAsk, how: words.anyoneNearbyCanFind },
  { value: "private", icon: "lock", title: words.hideTheDetails, how: words.peopleFindTheTitle },
  { value: "inviteOnly", icon: "mail", title: words.inviteOnly, how: words.hiddenFromEveryoneBut },
];

/** Who comes in, and how many. */
export function GuestsStep({ draft, set, least = 2 }: StepProps & { least?: number }) {
  const cents = draft.entryType === "paid" ? parsePrice(draft.price) : null;
  const entry = draft.entryType === "free" ? words.freeEntry : cents ? words.costs(formatPrice(cents, "EUR")) : words.noPriceYet;
  return (
    <>
      <Question title={words.howManyPeopleYou} note={least > 2 ? words.areOnTheList(least) : undefined}>
        <Stepper
          label={copy.common.people}
          value={draft.capacity}
          onChange={(capacity) => set({ capacity })}
          min={least}
          max={500}
        />
        <View className="flex-row flex-wrap gap-2">
          {SIZES.map((n) => (
            <Chip
              key={n}
              label={String(n)}
              accessibilityLabel={words.people(n)}
              selected={draft.capacity === n}
              disabled={n < least}
              onPress={() => set({ capacity: n })}
            />
          ))}
        </View>
      </Question>

      <Question title={words.whoCanFindIt}>
        <Choices options={WAYS_IN} value={draft.visibility} onChange={(visibility) => set({ visibility })} />
        <View className="gap-3 rounded-lg bg-sunken p-4" accessibilityLiveRegion="polite">
          <AppText variant="captionMedium" className="text-ink">
            {words.howItGoes}
          </AppText>
          <Steps steps={draft.visibility === "inviteOnly" ? words.howInvitesGo : words.howAskingGoes} />
          {draft.visibility === "inviteOnly" ? null : <AppText variant="caption">{words.friendsNeedntAsk}</AppText>}
        </View>
      </Question>

      <Fold
        icon="cake"
        title={words.ageAndEntry}
        summary={`${draft.minAge ?? MIN_AGE}+, ${entry}`}
        // A price that is missing has to be seen.
        startOpen={draft.entryType === "paid" && cents === null}
      >
        <Question title={words.ageLimit} note={words.guestsNeedABirthday}>
          <View className="flex-row flex-wrap gap-2">
            {AGES.map((age) => (
              <Chip key={age} label={`${age}+`} selected={(draft.minAge ?? MIN_AGE) === age} onPress={() => set({ minAge: age })} />
            ))}
          </View>
        </Question>
        <Question title={words.entry}>
          <SegmentedControl
            value={draft.entryType}
            onChange={(entryType) => set({ entryType })}
            options={[
              { value: "free", label: words.free },
              { value: "paid", label: words.paid },
            ]}
          />
          {draft.entryType === "paid" ? (
            <Input
              label={words.priceAPersonIn}
              need="needed"
              placeholder="10"
              keyboardType="decimal-pad"
              value={draft.price}
              onChangeText={(price) => set({ price })}
              containerClassName="mt-1"
              hint={words.guestsSeeItBefore}
            />
          ) : null}
        </Question>
      </Fold>

      <JobsFold draft={draft} set={set} />
    </>
  );
}
