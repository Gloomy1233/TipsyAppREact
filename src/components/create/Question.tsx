import React from "react";
import { View } from "react-native";
import { AppText } from "@/components/ui";
import type { EventDraft } from "@/utils/eventDraft";

export interface StepProps {
  draft: EventDraft;
  set: (patch: Partial<EventDraft>) => void;
}

/** Something the host answers with anything but a text field, which has a label of its own. */
export function Question({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <View className="gap-2.5">
      <AppText variant="label">{title}</AppText>
      {children}
      {note ? <AppText variant="caption">{note}</AppText> : null}
    </View>
  );
}

export const toggle = <T,>(list: T[], item: T): T[] =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
