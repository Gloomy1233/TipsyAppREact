import React, { useMemo } from "react";
import { View } from "react-native";
import { EventCard } from "@/components/events/EventCard";
import { AppText, Chip, Input } from "@/components/ui";
import { AMENITIES, DRESS_CODES, MUSIC_GENRES } from "@/constants/events";
import { useMyProfile } from "@/store/authStore";
import { LIMITS, previewOf } from "@/utils/eventDraft";
import { Question, toggle, type StepProps } from "./Question";
import { copy } from "@/copy";

/** The card as others will see it, and everything that is nice to know. */
export function ExtrasStep({ draft, set, editing = false }: StepProps & { editing?: boolean }) {
  const me = useMyProfile();
  const preview = useMemo(() => (me ? previewOf(draft, me) : null), [draft, me]);
  // From a party made before there was a list to pick from.
  const own = draft.dressCode && !DRESS_CODES.includes(draft.dressCode) ? draft.dressCode : null;
  return (
    <>
      {preview ? (
        <Question title={copy.extrasStep.howPeopleNearbySee}>
          <EventCard event={preview} preview />
        </Question>
      ) : null}
      {editing ? null : <AppText className="text-ink-dim">{copy.extrasStep.goodToGoAdd}</AppText>}

      <Question title={copy.extrasStep.music}>
        <View className="flex-row flex-wrap gap-2">
          {MUSIC_GENRES.map((m) => (
            <Chip
              key={m.id}
              size="sm"
              label={m.label}
              icon={m.icon}
              selected={draft.music.includes(m.id)}
              onPress={() => set({ music: toggle(draft.music, m.id) })}
            />
          ))}
        </View>
      </Question>
      <Question title={copy.extrasStep.whatsThere}>
        <View className="flex-row flex-wrap gap-2">
          {AMENITIES.map((a) => (
            <Chip
              key={a.id}
              size="sm"
              label={a.label}
              icon={a.icon}
              selected={draft.amenities.includes(a.id)}
              onPress={() => set({ amenities: toggle(draft.amenities, a.id) })}
            />
          ))}
        </View>
      </Question>
      <Question title={copy.extrasStep.dressCode}>
        <View className="flex-row flex-wrap gap-2">
          {(own ? [...DRESS_CODES, own] : DRESS_CODES).map((d) => (
            <Chip
              key={d}
              size="sm"
              label={d}
              selected={draft.dressCode === d}
              onPress={() => set({ dressCode: draft.dressCode === d ? null : d })}
            />
          ))}
        </View>
      </Question>
      <Input
        label={copy.extrasStep.houseRulesOnePer}
        multiline
        multilineHeight={100}
        value={draft.rulesText}
        onChangeText={(rulesText) => set({ rulesText })}
        maxLength={LIMITS.rules}
      />
      <Input
        label={copy.extrasStep.playlistLink}
        placeholder={copy.extrasStep.httpsOpenSpotifyCom}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        value={draft.playlistUrl}
        onChangeText={(playlistUrl) => set({ playlistUrl })}
        maxLength={LIMITS.link}
      />
    </>
  );
}
