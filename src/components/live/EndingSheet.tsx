import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { AppText, Button, Input, Sheet } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { storage, StorageKeys } from "@/services/storage";

/** The rules hold these too. */
const SONG_MAX = 80;
const LINE_MAX = 140;

/** Up to three songs to choose the last one from, and a line for the room. The songs are there again next time. */
export function EndingSheet({ eventId, visible, onClose }: { eventId: string; visible: boolean; onClose: () => void }) {
  const [songs, setSongs] = useState<string[]>(() => {
    const last = storage.getObject<string[]>(StorageKeys.lastSongs) ?? [];
    return [0, 1, 2].map((i) => last[i] ?? "");
  });
  const [line, setLine] = useState("");
  const start = useAction(
    async () => {
      const named = [...new Set(songs.map((s) => s.trim()).filter(Boolean))];
      await getApi().startEnding(eventId, named, line.trim() || null);
      storage.setObject(StorageKeys.lastSongs, named);
      onClose();
    },
    { title: copy.ending.couldntStart },
  );
  return (
    <Sheet visible={visible} onClose={onClose} label={copy.ending.startTheEnding}>
      <ScrollView className="shrink" contentContainerClassName="gap-5" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View className="gap-1">
          <AppText variant="heading">{copy.ending.whatCouldBeTheLast}</AppText>
          <AppText variant="caption">{copy.ending.theRoomPicks}</AppText>
        </View>
        {songs.map((song, i) => (
          <Input
            key={i}
            label={copy.ending.song(i + 1)}
            value={song}
            onChangeText={(text) => setSongs(songs.map((s, at) => (at === i ? text : s)))}
            maxLength={SONG_MAX}
          />
        ))}
        <Input label={copy.ending.aLineForTheRoom} placeholder={copy.ending.coatsAreIn} value={line} onChangeText={setLine} maxLength={LINE_MAX} />
        {start.error ? <AppText variant="caption" className="text-danger">{start.error}</AppText> : null}
        <Button title={copy.ending.threeSongsLeft} variant="live" size="lg" fullWidth loading={start.busy} onPress={() => start.run()} />
      </ScrollView>
    </Sheet>
  );
}
