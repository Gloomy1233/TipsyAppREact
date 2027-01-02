import React, { useRef, useState } from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { AppText, Avatar, Button, Card } from "@/components/ui";
import { copy } from "@/copy";
import { useMeetMove } from "@/hooks/useMeet";
import { useTheme } from "@/theme/ThemeProvider";
import { nameIn, otherOf } from "@/utils/meet";
import type { Meet, MeetStreet } from "@/utils/meetRoom";
import { PlayerPicker } from "./PlayerPicker";

const { duels } = copy.meet.decks;
const duelAt = (card: number) => duels[card % duels.length]!;

/** What the two of them do. */
export function DuelCard({ card, children }: { card: number; children?: React.ReactNode }) {
  const { palette } = useTheme();
  const { title, how } = duelAt(card);
  return (
    <View className="gap-2 rounded-lg p-5" style={{ backgroundColor: palette.paint.rose }}>
      <View className="flex-row items-center gap-3">
        <Icon name="trophy" size={26} onPaint play={card} />
        <AppText variant="heading" className="flex-1 text-on-paint">
          {title}
        </AppText>
      </View>
      <AppText className="text-on-paint">{how}</AppText>
      {children}
    </View>
  );
}

/** One minute in real life. Both say who won, and only then it counts. */
export function Duels({ eventId, userId, duel, people }: { eventId: string; userId: string; duel: Meet | null; people: MeetStreet["people"] }) {
  const words = copy.meet.duel;
  const [card, setCard] = useState(() => Math.floor(Math.random() * duels.length));
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const ask = useMeetMove(eventId, true);
  const pick = async (them: string) => {
    setPicked(them);
    if (await ask.run({ do: "duel", userId: them, card })) setPicking(false);
    setPicked(null);
  };
  if (duel) return <OpenDuel key={duel.id} eventId={eventId} userId={userId} duel={duel} />;
  return (
    <View className="gap-4">
      <View className="gap-1">
        <AppText variant="heading">{words.title}</AppText>
        <AppText className="text-ink-dim">{words.lead}</AppText>
      </View>
      <DuelCard card={card} />
      <View className="gap-2">
        <Button title={words.pick} size="lg" onPress={() => setPicking(true)} />
        <Button title={words.another} variant="ghost" icon="again" onPress={() => setCard((n) => (n + 1) % duels.length)} />
      </View>
      <PlayerPicker
        visible={picking}
        title={words.who}
        note={duelAt(card).title}
        people={people.filter((p) => p.userId !== userId)}
        busy={picked}
        error={ask.error}
        onPick={pick}
        onClose={() => setPicking(false)}
      />
    </View>
  );
}

function OpenDuel({ eventId, userId, duel }: { eventId: string; userId: string; duel: Meet }) {
  const words = copy.meet.duel;
  const themId = otherOf(duel, userId);
  const them = duel.people[themId];
  const name = nameIn(duel, userId);
  const move = useMeetMove(eventId);
  const mine = duel.answers[userId];
  // I said something, and it is empty again: they said something else.
  const said = useRef(false);
  const disagree = said.current && !mine;
  if (mine) said.current = true;
  const won = (winnerId: string | null) => move.run({ do: "won", meetId: duel.id, winnerId });
  return (
    <Card className="gap-5 p-5">
      <View className="flex-row items-center gap-4">
        <Avatar uri={them?.avatarUrl} name={them?.name ?? name} size="lg" />
        <AppText variant="heading" className="flex-1">
          {duel.state === "asked" ? words.waiting(name) : words.versus(name)}
        </AppText>
      </View>
      <DuelCard card={duel.card} />
      {duel.state === "open" ? (
        mine ? (
          <AppText variant="bodySemibold" className="text-center" accessibilityLiveRegion="polite">
            {words.said(name)}
          </AppText>
        ) : (
          <View className="gap-3">
            <AppText variant="bodySemibold" accessibilityLiveRegion="polite">
              {disagree ? words.again : words.whoWon}
            </AppText>
            <View className="flex-row flex-wrap gap-2">
              <Button title={words.me} disabled={move.busy} onPress={() => won(userId)} />
              <Button title={name} variant="secondary" disabled={move.busy} onPress={() => won(themId)} />
              <Button title={words.nobody} variant="secondary" disabled={move.busy} onPress={() => won(null)} />
            </View>
          </View>
        )
      ) : null}
      <Button title={duel.state === "asked" ? words.takeBack : words.gone} variant="ghost" disabled={move.busy} onPress={() => move.run({ do: "skip", meetId: duel.id })} />
    </Card>
  );
}
