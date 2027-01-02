import React, { useMemo } from "react";
import { View } from "react-native";
import { EventCard } from "@/components/events/EventCard";
import { AppText, Chip, Fold, Input } from "@/components/ui";
import { AMENITIES, amenityMeta, DRESS_CODES, MUSIC_GENRES, musicMeta } from "@/constants/events";
import { useMyProfile } from "@/store/authStore";
import { LIMITS, linesOf, previewOf, stepProblem } from "@/utils/eventDraft";
import { Steps } from "./Choices";
import { FeaturesFold } from "./FeaturesFold";
import { Question, toggle, type StepProps } from "./Question";
import { copy } from "@/copy";

const words = copy.extrasStep;

/** The card as others will see it, what happens next, and everything that is nice to know. */
export function ExtrasStep({ draft, set, editing = false }: StepProps & { editing?: boolean }) {
  const me = useMyProfile();
  const preview = useMemo(() => (me ? previewOf(draft, me) : null), [draft, me]);
  // From a party made before there was a list to pick from.
  const own = draft.dressCode && !DRESS_CODES.includes(draft.dressCode) ? draft.dressCode : null;
  const rules = linesOf(draft.rulesText).length;
  const invited = draft.visibility === "inviteOnly";
  return (
    <>
      {editing ? null : (
        <View className="gap-1">
          <AppText variant="heading">{words.youreReady}</AppText>
          <AppText className="text-ink-dim">{words.goodToGoAdd}</AppText>
        </View>
      )}
      {preview ? (
        <Question title={invited ? words.howGuestsSee : words.howPeopleNearbySee}>
          <EventCard event={preview} preview />
        </Question>
      ) : null}
      {editing ? null : (
        <View className="gap-3 rounded-lg bg-sunken p-4">
          <AppText variant="captionMedium" className="text-ink">
            {words.whatHappensNext}
          </AppText>
          <Steps steps={invited ? words.nextWithCodes : words.nextWhenPeopleAsk} />
        </View>
      )}

      <View className="gap-3">
        <AppText variant="label">{words.allOptional}</AppText>
        <FeaturesFold draft={draft} set={set} />
        <Fold
          icon="music"
          title={words.music}
          summary={draft.music.length ? draft.music.map((m) => musicMeta(m).label).join(", ") : words.musicHint}
          // A link that doesn't work has to be seen.
          startOpen={stepProblem(draft, "extras") !== null}
        >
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
          <Input
            label={words.playlistLink}
            placeholder={words.httpsOpenSpotifyCom}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            value={draft.playlistUrl}
            onChangeText={(playlistUrl) => set({ playlistUrl })}
            maxLength={LIMITS.link}
          />
        </Fold>
        <Fold
          icon="drinks"
          title={words.whatsThere}
          summary={draft.amenities.length ? draft.amenities.map((a) => amenityMeta(a).label).join(", ") : words.whatsThereHint}
        >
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
        </Fold>
        <Fold icon="dress" title={words.dressCode} summary={draft.dressCode ?? words.dressCodeHint}>
          <View className="flex-row flex-wrap gap-2">
            {(own ? [...DRESS_CODES, own] : DRESS_CODES).map((d) => (
              <Chip key={d} size="sm" label={d} selected={draft.dressCode === d} onPress={() => set({ dressCode: draft.dressCode === d ? null : d })} />
            ))}
          </View>
        </Fold>
        <Fold icon="list" title={words.houseRules} summary={rules ? words.countRules(rules) : words.houseRulesHint}>
          <Input
            label={words.houseRulesOnePer}
            multiline
            multilineHeight={100}
            value={draft.rulesText}
            onChangeText={(rulesText) => set({ rulesText })}
            maxLength={LIMITS.rules}
          />
        </Fold>
      </View>
    </>
  );
}
