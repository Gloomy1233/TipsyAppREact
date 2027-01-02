import React, { useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { Icon } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Avatar, Burst, useToast } from "@/components/ui";
import { copy } from "@/copy";
import { useGrew } from "@/hooks/useGrew";
import { useMeetMove } from "@/hooks/useMeet";
import { arrive } from "@/theme/motion";
import { useTheme } from "@/theme/ThemeProvider";
import { cardOf, firstName, inRow, type Square } from "@/utils/meet";
import { SQUARES, type Meet, type MeetStreet } from "@/utils/meetRoom";
import { PlayerPicker } from "./PlayerPicker";

/** "Find somebody who …": nine reasons to ask a stranger something. */
export function Squares({ eventId, userId, meets, people, now }: { eventId: string; userId: string; meets: Meet[]; people: MeetStreet["people"]; now: number }) {
  const words = copy.meet.face;
  const card = cardOf(eventId, userId, meets, now);
  const rows = inRow(card);
  const newRow = useGrew(rows.size);
  const found = card.filter((s) => s.state === "found").length;
  const [open, setOpen] = useState<number | null>(null);
  // Stays while the sheet goes down.
  const [shown, setShown] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const ask = useMeetMove(eventId, true);
  const toast = useToast();
  const pick = async (them: string) => {
    if (open === null) return;
    setPicked(them);
    if (await ask.run({ do: "face", userId: them, square: open })) setOpen(null);
    setPicked(null);
  };
  return (
    <View className="gap-4">
      <View className="gap-1">
        <AppText variant="heading">{words.title}</AppText>
        <AppText className="text-ink-dim">{words.lead}</AppText>
      </View>
      <View className="flex-row flex-wrap justify-between gap-y-2.5">
        {newRow ? <Burst play={newRow} radius={200} /> : null}
        {card.map((square, i) => (
          <SquareTile
            key={square.text}
            square={square}
            lit={rows.has(i)}
            onPress={() => {
              if (square.who) return toast.show("info", square.text, (square.state === "found" ? words.found : words.waiting)(firstName(square.who.name)));
              setShown(i);
              setOpen(i);
            }}
          />
        ))}
      </View>
      <AppText variant="bodySemibold" className="text-center" accessibilityLiveRegion="polite">
        {found === SQUARES ? words.all : rows.size ? `${words.row} ${words.count(found, SQUARES)}` : words.count(found, SQUARES)}
      </AppText>
      <PlayerPicker
        visible={open !== null}
        title={words.who(card[shown]!.text)}
        note={words.whoNote}
        people={people.filter((p) => p.userId !== userId)}
        busy={picked}
        error={ask.error}
        onPick={pick}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

function SquareTile({ square, lit, onPress }: { square: Square; /** In a row of three. */ lit: boolean; onPress: () => void }) {
  const { palette } = useTheme();
  const words = copy.meet.face;
  const { text, state, who } = square;
  const name = who ? firstName(who.name) : "";
  const found = state === "found";
  return (
    <AnimatedPressable
      accessibilityLabel={`${text}. ${found ? words.found(name) : state === "asked" ? words.waiting(name) : words.free}`}
      haptic="light"
      pressScale={0.94}
      onPress={onPress}
      className={found ? "min-h-[118px] w-[31.5%] items-center justify-between gap-2 rounded-lg p-2.5" : "min-h-[118px] w-[31.5%] items-center justify-between gap-2 rounded-lg border border-edge bg-surface p-2.5"}
      style={found ? { backgroundColor: palette.paint[lit ? "honey" : "pistachio"] } : undefined}
    >
      <AppText variant="caption" maxFontSizeMultiplier={1.3} className={found ? "text-center text-on-paint" : "text-center text-ink"}>
        {text}
      </AppText>
      {who ? (
        <Animated.View entering={arrive.pop} className={found ? "" : "opacity-60"}>
          <Avatar uri={who.avatarUrl} name={who.name} size="sm" />
        </Animated.View>
      ) : (
        <Icon name="search" size={20} color={palette.inkDim} paint={null} />
      )}
    </AnimatedPressable>
  );
}
