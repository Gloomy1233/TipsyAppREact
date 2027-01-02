import React, { useState } from "react";
import { View } from "react-native";
import { AppText, Button, Chip, Input } from "@/components/ui";
import { FieldNote } from "@/components/ui/FieldNote";
import { copy } from "@/copy";
import { useMeetMove } from "@/hooks/useMeet";
import type { MyMeeting } from "@/types/models";
import { CLUE_MAX, type MeetAs, type MeetWish } from "@/utils/meetRoom";

const AS: MeetAs[] = ["woman", "man", "nonbinary", "unsaid"];
const WISHES: MeetWish[] = ["women", "men", "everyone"];

/** Three questions, and nothing else: who I am, who I'd like to meet, how they find me. */
export function JoinMeet({ eventId, me, onDone }: { eventId: string; /** What I said before. */ me: MyMeeting | null; onDone?: () => void }) {
  const words = copy.meet.join;
  const before = me?.in ? me : null;
  // Never guessed: nothing is picked for anybody.
  const [as, setAs] = useState<MeetAs | null>(before?.as ?? null);
  const [wish, setWish] = useState<MeetWish>(before?.wish ?? "everyone");
  const [clue, setClue] = useState(before?.clue ?? "");
  const move = useMeetMove(eventId, true);
  const go = async () => {
    if (as && (await move.run({ do: "join", as, wish, clue: clue.trim() || null }))) onDone?.();
  };
  return (
    <View className="gap-6">
      <View className="gap-2.5">
        <AppText variant="label">{words.iAm}</AppText>
        <View className="flex-row flex-wrap gap-2">
          {AS.map((x) => (
            <Chip key={x} label={words.as[x]} selected={as === x} onPress={() => setAs(x)} />
          ))}
        </View>
        {as === "nonbinary" || as === "unsaid" ? <AppText variant="caption">{words.onlyEveryone}</AppText> : null}
      </View>
      <View className="gap-2.5">
        <AppText variant="label">{words.wish}</AppText>
        <View className="flex-row flex-wrap gap-2">
          {WISHES.map((x) => (
            <Chip key={x} label={words.wishes[x]} selected={wish === x} onPress={() => setWish(x)} />
          ))}
        </View>
        <AppText variant="caption">{words.privately}</AppText>
      </View>
      <Input
        label={words.clue}
        need="optional"
        placeholder={words.clueExample}
        hint={words.clueNote}
        maxLength={CLUE_MAX}
        value={clue}
        onChangeText={setClue}
        returnKeyType="done"
      />
      <FieldNote error={move.error ?? undefined} />
      <View className="gap-2">
        <Button title={before ? words.save : words.go} size="lg" disabled={!as} loading={move.busy} onPress={go} />
        {before ? null : (
          <AppText variant="caption" className="text-center">
            {as ? words.stopAnyTime : words.pickFirst}
          </AppText>
        )}
      </View>
    </View>
  );
}
