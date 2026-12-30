import React from "react";
import { View } from "react-native";
import { CoverPicker } from "@/components/events/CoverPicker";
import { Icon } from "@/components/icons/Icon";
import { AppText, Card, Chip, Input, ListRow } from "@/components/ui";
import { EVENT_CATEGORIES } from "@/constants/events";
import type { TipsyEvent } from "@/types/models";
import { dayLabel } from "@/utils/datetime";
import { LIMITS } from "@/utils/eventDraft";
import { pluralize } from "@/utils/format";
import { Question, type StepProps } from "./Question";

/** What it is: the name, the words, the kind and the picture. */
export function PartyStep({ draft, set, from }: StepProps & { from?: TipsyEvent }) {
  const words = draft.description.trim().length;
  return (
    <>
      {from && draft.previous ? (
        <Card className="p-4">
          <View className="flex-row items-center gap-3">
            <Icon name="again" size={26} />
            <View className="flex-1">
              <AppText variant="subheading">{from.title}</AppText>
              <AppText variant="caption">
                {dayLabel(from.startsAt, from.timezone)},{" "}
                {pluralize(from.counts.approved, "person was", "people were")} there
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

      <Input
        label="Title"
        placeholder="Neon Nights: Balcony Edition"
        value={draft.title}
        onChangeText={(title) => set({ title })}
        maxLength={LIMITS.title}
      />
      <Question title="What kind of party?">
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
      </Question>
      <Input
        label="Description"
        placeholder="What should guests expect? Vibe, plan, what to bring…"
        multiline
        multilineHeight={120}
        value={draft.description}
        onChangeText={(description) => set({ description })}
        maxLength={LIMITS.description}
        hint={words > 0 && words < 20 ? `${20 - words} more characters to go` : undefined}
      />
      <Question title="Cover">
        <CoverPicker
          value={{ photo: draft.coverUri, video: draft.coverVideoUri, photoFromVideo: draft.coverFromVideo }}
          onChange={({ photo, video, photoFromVideo }) =>
            set({ coverUri: photo, coverVideoUri: video, coverFromVideo: photoFromVideo })
          }
        />
      </Question>
    </>
  );
}
