import React from "react";
import { View } from "react-native";
import { Chip, Input, SegmentedControl, Stepper } from "@/components/ui";
import type { EventVisibility } from "@/types/models";
import { Question, type StepProps } from "./Question";
import { copy } from "@/copy";

const SIZES = [10, 20, 30, 50, 100];
const AGES = [null, 18, 21, 23, 25];

const WHO: Record<EventVisibility, string> = {
  public: copy.guestsStep.anyoneNearbyCanFind,
  private:
    copy.guestsStep.peopleFindTheTitle,
  // Only for a party that was made like this before. Nobody can be invited yet.
  inviteOnly: copy.guestsStep.hiddenFromEveryoneBut,
};

/** Who comes in, and how many. */
export function GuestsStep({ draft, set, least = 2 }: StepProps & { least?: number }) {
  return (
    <>
      <Question
        title={copy.guestsStep.howManyPeopleYou}
        note={least > 2 ? copy.guestsStep.areOnTheList(least) : undefined}
      >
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
              accessibilityLabel={copy.guestsStep.people(n)}
              selected={draft.capacity === n}
              disabled={n < least}
              onPress={() => set({ capacity: n })}
            />
          ))}
        </View>
      </Question>

      <Question title={copy.guestsStep.whoCanFindIt} note={WHO[draft.visibility]}>
        <SegmentedControl
          value={draft.visibility}
          onChange={(visibility) => set({ visibility })}
          options={[
            { value: "public", label: copy.common.public, icon: "show" },
            { value: "private", label: copy.common.private, icon: "lock" },
            ...(draft.visibility === "inviteOnly"
              ? [{ value: "inviteOnly" as const, label: copy.guestsStep.inviteOnly, icon: "mail" as const }]
              : []),
          ]}
        />
      </Question>

      <Question
        title={copy.guestsStep.ageLimit}
        note={
          draft.minAge
            ? copy.guestsStep.guestsNeedABirthday
            : undefined
        }
      >
        <View className="flex-row flex-wrap gap-2">
          {AGES.map((age) => (
            <Chip
              key={String(age)}
              label={age ? `${age}+` : copy.guestsStep.none}
              selected={draft.minAge === age}
              onPress={() => set({ minAge: age })}
            />
          ))}
        </View>
      </Question>

      <Question title={copy.guestsStep.entry}>
        <SegmentedControl
          value={draft.entryType}
          onChange={(entryType) => set({ entryType })}
          options={[
            { value: "free", label: copy.guestsStep.free },
            { value: "paid", label: copy.guestsStep.paid },
          ]}
        />
        {draft.entryType === "paid" ? (
          <Input
            label={copy.guestsStep.priceAPersonIn}
            placeholder="10"
            keyboardType="decimal-pad"
            value={draft.price}
            onChangeText={(price) => set({ price })}
            containerClassName="mt-1"
            hint={copy.guestsStep.guestsSeeItBefore}
          />
        ) : null}
      </Question>
    </>
  );
}
