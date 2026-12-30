import React, { useMemo } from "react";
import { View } from "react-native";
import { EventCard } from "@/components/events/EventCard";
import { AppText, Chip, Input } from "@/components/ui";
import { AMENITIES, DRESS_CODES, MUSIC_GENRES } from "@/constants/events";
import { useMyProfile } from "@/store/authStore";
import { LIMITS, previewOf } from "@/utils/eventDraft";
import { Question, toggle, type StepProps } from "./Question";

/** The card as others will see it, and everything that is nice to know. */
export function ExtrasStep({ draft, set }: StepProps) {
  const me = useMyProfile();
  const preview = useMemo(() => (me ? previewOf(draft, me) : null), [draft, me]);
  return (
    <>
      {preview ? (
        <Question title="How people nearby see it">
          <EventCard event={preview} preview />
        </Question>
      ) : null}
      <AppText className="text-ink-dim">Good to go. Add as much of the rest as you like.</AppText>

      <Question title="Music">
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
      <Question title="What's there">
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
      <Question title="Dress code">
        <View className="flex-row flex-wrap gap-2">
          {DRESS_CODES.map((d) => (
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
        label="House rules, one per line"
        multiline
        multilineHeight={100}
        value={draft.rulesText}
        onChangeText={(rulesText) => set({ rulesText })}
        maxLength={LIMITS.rules}
      />
      <Input
        label="Playlist link"
        placeholder="https://open.spotify.com/…"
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
