import { FlashList } from "@shopify/flash-list";
import React, { useState } from "react";
import { View } from "react-native";
import { AppText, Avatar, Input, ListRow, Sheet } from "@/components/ui";
import { copy } from "@/copy";
import type { MeetStreet } from "@/utils/meetRoom";

const SEARCH_FROM = 8;

/** Pick a face out of everybody who is in. Nobody who didn't join can be picked. */
export function PlayerPicker({
  visible,
  title,
  note,
  people,
  busy,
  error,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  note?: string;
  people: MeetStreet["people"];
  /** Who was picked and is being asked. */
  busy: string | null;
  error: string | null;
  onPick: (userId: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const wanted = query.trim().toLowerCase();
  const rows = [...people].sort((a, b) => a.name.localeCompare(b.name)).filter((p) => p.name.toLowerCase().includes(wanted));
  return (
    <Sheet visible={visible} onClose={onClose} onClosed={() => setQuery("")} label={title}>
      <View className="gap-4">
        <View className="gap-1">
          <AppText variant="heading">{title}</AppText>
          {note ? <AppText variant="caption">{note}</AppText> : null}
        </View>
        {error ? (
          <AppText variant="caption" className="text-danger" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
        {people.length >= SEARCH_FROM ? (
          <Input icon="search" accessibilityLabel={copy.meet.face.search} placeholder={copy.meet.face.search} value={query} onChangeText={setQuery} autoCorrect={false} />
        ) : null}
        {rows.length === 0 ? (
          <AppText className="py-6 text-center text-ink-dim">{people.length ? copy.meet.face.noMatch : copy.meet.face.empty}</AppText>
        ) : (
          <View style={{ height: Math.min(rows.length * 64, 384) }}>
            <FlashList
              data={rows}
              extraData={busy}
              keyExtractor={(p) => p.userId}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <ListRow
                  left={<Avatar uri={item.avatarUrl} name={item.name} size="md" />}
                  title={item.name}
                  loading={busy === item.userId}
                  disabled={busy !== null}
                  onPress={() => onPick(item.userId)}
                />
              )}
            />
          </View>
        )}
      </View>
    </Sheet>
  );
}
