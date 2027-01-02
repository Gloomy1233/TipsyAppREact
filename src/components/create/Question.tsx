import React from "react";
import { View } from "react-native";
import { AppText, NeedTag, type Need } from "@/components/ui";
import type { EventDraft } from "@/utils/eventDraft";

export interface StepProps {
  draft: EventDraft;
  set: (patch: Partial<EventDraft>) => void;
}

/** Something the host answers with anything but a text field, which has a label of its own. */
export function Question({ title, need, note, children }: { title: string; need?: Need; note?: string; children: React.ReactNode }) {
  return (
    <View className="gap-2.5">
      <View className="flex-row items-baseline justify-between gap-3">
        <AppText variant="label" className="shrink">
          {title}
        </AppText>
        {need ? <NeedTag need={need} /> : null}
      </View>
      {children}
      {note ? <AppText variant="caption">{note}</AppText> : null}
    </View>
  );
}

export const toggle = <T,>(list: T[], item: T): T[] =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
