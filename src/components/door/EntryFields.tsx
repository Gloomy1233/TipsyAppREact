import React, { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { AppText, Button, Input, Sheet, useToast } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import type { EntryInfo } from "@/types/models";
import { cleanEntry, NO_ENTRY } from "@/utils/eventDraft";

/** The rules hold it too. */
const ENTRY_MAX = 60;

const FIELDS = [
  ["bell", copy.atTheDoor.nameOnTheBell, "Papadakis"],
  ["floor", copy.atTheDoor.floor, copy.atTheDoor.egFourth],
  ["hint", copy.atTheDoor.hint, copy.atTheDoor.egLift],
  ["exit", copy.atTheDoor.howToGetOut, copy.atTheDoor.egExit],
] as const;

/** Which bell, which floor, and how to get out. All optional. */
export function EntryFields({ value, onChange }: { value: EntryInfo; onChange: (value: EntryInfo) => void }) {
  return (
    <View className="gap-4">
      {FIELDS.map(([key, label, example]) => (
        <Input
          key={key}
          label={label}
          placeholder={example}
          value={value[key] ?? ""}
          onChangeText={(text) => onChange({ ...value, [key]: text })}
          maxLength={ENTRY_MAX}
        />
      ))}
    </View>
  );
}

/** The same for a party that is published. */
export function EntrySheet({
  eventId,
  info,
  visible,
  onClose,
  onSaved,
}: {
  eventId: string;
  info: EntryInfo | null;
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [value, setValue] = useState(info ?? NO_ENTRY);
  useEffect(() => {
    if (visible) setValue(info ?? NO_ENTRY);
  }, [visible, info]);
  const save = useAction(
    async () => {
      await getApi().setEntryInfo(eventId, cleanEntry(value));
      onSaved();
      onClose();
      toast.show("success", copy.atTheDoor.guestsSeeIt);
    },
    { title: copy.atTheDoor.couldntSave },
  );
  return (
    <Sheet visible={visible} onClose={onClose} label={copy.atTheDoor.howPeopleGetIn}>
      <ScrollView className="shrink" contentContainerClassName="gap-5" keyboardShouldPersistTaps="handled">
        <View className="gap-1">
          <AppText variant="heading">{copy.atTheDoor.howPeopleGetIn}</AppText>
          <AppText variant="caption">{copy.atTheDoor.onlyWithTheAddress}</AppText>
        </View>
        <EntryFields value={value} onChange={setValue} />
        {save.error ? <AppText variant="caption" className="text-danger">{save.error}</AppText> : null}
        <Button title={copy.atTheDoor.save} size="lg" fullWidth loading={save.busy} onPress={() => save.run()} />
      </ScrollView>
    </Sheet>
  );
}

/** For the edit screen. It saves on its own, not with the rest. */
export function EntryButton({ eventId }: { eventId: string }) {
  const [info, setInfo] = useState<EntryInfo | null>(null);
  const [open, setOpen] = useState(false);
  const show = useAction(async () => {
    setInfo(await getApi().getEntryInfo(eventId));
    setOpen(true);
  });
  return (
    <>
      <Button title={copy.atTheDoor.howPeopleGetIn} icon="bell" variant="secondary" loading={show.busy} onPress={() => show.run()} />
      <EntrySheet eventId={eventId} info={info} visible={open} onClose={() => setOpen(false)} onSaved={() => {}} />
    </>
  );
}
