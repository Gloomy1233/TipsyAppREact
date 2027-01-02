import React from "react";
import { View } from "react-native";
import { AppText, Button, Fold, ListRow } from "@/components/ui";
import { EXTRA_ICONS } from "@/constants/extras";
import { copy } from "@/copy";
import { PARTY_EXTRAS } from "@/utils/extras";
import { toggle, type StepProps } from "./Question";

const words = copy.features;

/** What this party does without. A dinner for ten needs no games, and some hosts want no photos. */
export function FeaturesFold({ draft, set }: StepProps) {
  const off = draft.off ?? [];
  const on = PARTY_EXTRAS.filter((extra) => !off.includes(extra));
  const summary = off.length === 0 ? words.everythingIsOn : on.length === 0 ? words.onlyTheBasics : words.without(PARTY_EXTRAS.filter((e) => off.includes(e)).map((e) => words.short[e]));
  return (
    <Fold icon="settings" title={words.keepItSimple} summary={summary}>
      <AppText variant="caption">{words.switchOff}</AppText>
      <Button
        title={on.length > 0 ? words.allOff : words.allOn}
        variant="secondary"
        size="sm"
        className="self-start"
        onPress={() => set({ off: on.length > 0 ? [...PARTY_EXTRAS] : [] })}
      />
      <View>
        {PARTY_EXTRAS.map((extra) => (
          <ListRow
            key={extra}
            icon={EXTRA_ICONS[extra]}
            title={words.name[extra]}
            subtitle={words.about[extra]}
            switchValue={!off.includes(extra)}
            onSwitchChange={() => set({ off: toggle(off, extra) })}
            className="px-0"
          />
        ))}
      </View>
      <AppText variant="caption">{words.alwaysThere}</AppText>
    </Fold>
  );
}
