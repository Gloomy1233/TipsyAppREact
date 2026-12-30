import React from "react";
import { View } from "react-native";
import { Chip, Input, SegmentedControl, Stepper } from "@/components/ui";
import type { EventVisibility } from "@/types/models";
import { Question, type StepProps } from "./Question";

const SIZES = [10, 20, 30, 50, 100];
const AGES = [null, 18, 21, 23, 25];

const WHO: Record<EventVisibility, string> = {
  public: "Anyone nearby can find it and ask for a spot. You answer every one.",
  private:
    "People find the title, cover, time and area, and can ask. The description, house rules and guest list open once you let them in.",
  // Only for a party that was made like this before. Nobody can be invited yet.
  inviteOnly: "Hidden from everyone but you and people already on the list.",
};

/** Who comes in, and how many. */
export function GuestsStep({ draft, set }: StepProps) {
  return (
    <>
      <Question title="How many people, you included?">
        <Stepper
          label="People"
          value={draft.capacity}
          onChange={(capacity) => set({ capacity })}
          min={2}
          max={500}
        />
        <View className="flex-row flex-wrap gap-2">
          {SIZES.map((n) => (
            <Chip
              key={n}
              label={String(n)}
              accessibilityLabel={`${n} people`}
              selected={draft.capacity === n}
              onPress={() => set({ capacity: n })}
            />
          ))}
        </View>
      </Question>

      <Question title="Who can find it?" note={WHO[draft.visibility]}>
        <SegmentedControl
          value={draft.visibility}
          onChange={(visibility) => set({ visibility })}
          options={[
            { value: "public", label: "Public", icon: "show" },
            { value: "private", label: "Private", icon: "lock" },
            ...(draft.visibility === "inviteOnly"
              ? [{ value: "inviteOnly" as const, label: "Invite only", icon: "mail" as const }]
              : []),
          ]}
        />
      </Question>

      <Question
        title="Age limit"
        note={
          draft.minAge
            ? "Guests need a birthday on their profile to ask. Nobody checks that it's true, so look at IDs at the door."
            : undefined
        }
      >
        <View className="flex-row flex-wrap gap-2">
          {AGES.map((age) => (
            <Chip
              key={String(age)}
              label={age ? `${age}+` : "None"}
              selected={draft.minAge === age}
              onPress={() => set({ minAge: age })}
            />
          ))}
        </View>
      </Question>

      <Question title="Entry">
        <SegmentedControl
          value={draft.entryType}
          onChange={(entryType) => set({ entryType })}
          options={[
            { value: "free", label: "Free" },
            { value: "paid", label: "Paid" },
          ]}
        />
        {draft.entryType === "paid" ? (
          <Input
            label="Price a person, in euros"
            placeholder="10"
            keyboardType="decimal-pad"
            value={draft.price}
            onChangeText={(price) => set({ price })}
            containerClassName="mt-1"
            hint="Guests see it before they ask. You collect it yourself at the door"
          />
        ) : null}
      </Question>
    </>
  );
}
