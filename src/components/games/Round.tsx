import React, { useState } from "react";
import { View } from "react-native";
import Animated, { FlipInEasyY } from "react-native-reanimated";
import { Icon } from "@/components/icons/Icon";
import { AnimatedPressable, AppText, Avatar, Button } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import type { Player } from "@/hooks/useGame";
import { getApi } from "@/services/api";
import { useTheme } from "@/theme/ThemeProvider";
import { duration, arrive } from "@/theme/motion";
import type { Game } from "@/types/models";
import { cn } from "@/utils/cn";
import { fewerSide, gameOf, kingsCard, mostVoted, pairOf, promptOf } from "@/utils/games";
import { HotPhone } from "./HotPhone";
import { Table } from "./Table";

export interface RoundProps {
  eventId: string;
  game: Game;
  players: Player[];
  userId: string;
  /** What I answered in this round. */
  mine: string | null;
}

const oneOf = (game: Game) => (game.sips ? copy.games.aSip : copy.games.aPoint);
const nameOf = (players: Player[], id: string | null) => players.find((p) => p.id === id)?.name ?? copy.games.someone;

/** A card from the deck, in the color of its game. Turns over when a new one is drawn. */
function PromptCard({ game, above, children }: { game: Game; above?: string; children: string }) {
  const { palette } = useTheme();
  return (
    <Animated.View
      key={`${game.round}${above}`}
      entering={FlipInEasyY.duration(duration.door)}
      accessible
      accessibilityLiveRegion="polite"
      className="min-h-[168px] justify-center gap-2 rounded-xl p-6"
      style={{ backgroundColor: palette.paint[gameOf(game.kind).paint] }}
    >
      {above ? (
        <AppText variant="bodySemibold" className="text-on-paint">
          {above}
        </AppText>
      ) : null}
      <AppText variant="title" className="text-on-paint">
        {children}
      </AppText>
    </Animated.View>
  );
}

function useAnswer({ eventId, userId, game, mine }: RoundProps) {
  return useAction((choice: string) => getApi().answerRound(eventId, userId, game.round, choice), {
    title: copy.games.couldntDoThat,
    // Free again once my choice shows, to change my mind or for the next card.
    until: `${game.round} ${mine}`,
  });
}

/** One of two. Once it is counted it shows how many took it. */
function Side({
  label,
  picked,
  share,
  onPress,
}: {
  label: string;
  picked: boolean;
  /** 0 to 1, or null while it is open. */
  share: number | null;
  /** Without it there is nothing to press: I only watch. */
  onPress?: () => void;
}) {
  const shown = share !== null;
  return (
    <AnimatedPressable
      accessibilityRole="radio"
      accessibilityState={{ checked: picked, disabled: !onPress }}
      accessibilityLabel={shown ? `${label}. ${copy.games.percent(Math.round(share * 100))}` : label}
      disabled={!onPress}
      isStatus
      haptic="light"
      pressScale={0.98}
      onPress={onPress}
      className={cn("min-h-[76px] flex-row items-center gap-3 overflow-hidden rounded-lg border-2 bg-surface px-5 py-4", picked ? "border-brand" : "border-edge")}
    >
      {shown ? (
        // In a box of its own: Android takes the padding off a percentage, a browser doesn't.
        <View className="absolute inset-0">
          {/* The soft colour is faint by day in some looks. Its end isn't. */}
          <Animated.View entering={arrive.side} className={cn("h-full bg-brand-soft", share > 0 && "border-r-4 border-brand")} style={{ width: `${share * 100}%` }} />
        </View>
      ) : null}
      {picked ? <Icon name="check" size={22} /> : null}
      <AppText variant="heading" className="flex-1">
        {label}
      </AppText>
      {shown ? <AppText variant="heading">{copy.games.percent(Math.round(share * 100))}</AppText> : null}
    </AnimatedPressable>
  );
}

function TruthRound({ eventId, game, players, userId }: RoundProps) {
  const mine = game.turnId === userId;
  const name = nameOf(players, game.turnId);
  const prompt = promptOf(game);
  const choose = useAction((choice: "truth" | "dare") => getApi().chooseTruth(eventId, choice), { title: copy.games.couldntDoThat, until: `${game.round} ${game.choice}` });
  return (
    <>
      <Table players={players} turnId={game.turnId} round={game.round} bottle />
      {!game.turnId ? (
        <AppText className="text-center">{copy.games.turnGone}</AppText>
      ) : prompt ? (
        <>
          <PromptCard game={game} above={game.choice === "dare" ? copy.games.dareFor(name) : copy.games.truthFor(name)}>
            {prompt}
          </PromptCard>
          <AppText variant="caption" className="text-center">
            {copy.games.didIt}
          </AppText>
        </>
      ) : (
        <Animated.View
          // Once the bottle has come to rest.
          key={game.round}
          entering={arrive.late}
          className="gap-4"
        >
          <AppText variant="title" className="text-center" accessibilityLiveRegion="polite">
            {mine ? copy.games.yourTurn : copy.games.turnOf(name)}
          </AppText>
          {mine ? (
            <View className="flex-row gap-3">
              <Button title={copy.games.truth} variant="secondary" size="lg" className="flex-1" disabled={choose.busy} onPress={() => choose.run("truth")} />
              <Button title={copy.games.dare} size="lg" className="flex-1" disabled={choose.busy} onPress={() => choose.run("dare")} />
            </View>
          ) : null}
        </Animated.View>
      )}
    </>
  );
}

function NeverRound(props: RoundProps) {
  const { game, players, userId, mine } = props;
  const answer = useAnswer(props);
  const { a = 0, b = 0 } = game.tally;
  const n = a + b;
  const plays = game.players.includes(userId) && players.length > 0;
  return (
    <>
      <PromptCard game={game} above={copy.games.neverStart}>
        {promptOf(game) ?? ""}
      </PromptCard>
      {game.phase === "show" ? (
        <Animated.View entering={arrive.pop} className="items-center gap-3 rounded-xl border border-edge bg-surface p-6" accessible>
          <View className="flex-row flex-wrap justify-center gap-2">
            {Array.from({ length: n }, (_, i) => (
              <View key={i} className={cn("h-5 w-5 rounded-full", i < a ? "bg-brand-mark" : "bg-sunken")} />
            ))}
          </View>
          <AppText variant="title" className="text-center">
            {n ? copy.games.have(a, n) : copy.games.nobodyAnswered}
          </AppText>
          {mine ? <AppText>{mine === "a" ? copy.games.thatsYou(oneOf(game)) : copy.games.notYou}</AppText> : null}
        </Animated.View>
      ) : plays ? (
        <>
          <View className="flex-row gap-3" accessibilityRole="radiogroup">
            {(["a", "b"] as const).map((choice) => (
              <Button
                key={choice}
                title={choice === "a" ? copy.games.iHave : copy.games.never}
                variant={mine === choice ? "primary" : "secondary"}
                icon={mine === choice ? "check" : undefined}
                size="lg"
                className="flex-1"
                accessibilityState={{ selected: mine === choice }}
                disabled={answer.busy}
                isStatus
                onPress={() => answer.run(choice)}
              />
            ))}
          </View>
          <AppText variant="caption" className="text-center">
            {mine ? copy.games.lockedIn : copy.games.secret}
          </AppText>
        </>
      ) : null}
    </>
  );
}

function LikelyRound(props: RoundProps) {
  const { game, players, userId, mine } = props;
  const answer = useAnswer(props);
  const winners = players.filter((p) => mostVoted(game.tally).includes(p.id));
  const plays = game.players.includes(userId);
  return (
    <>
      <PromptCard game={game}>{promptOf(game) ?? ""}</PromptCard>
      {game.phase === "show" ? (
        <Animated.View entering={arrive.pop} className="items-center gap-3 rounded-xl border border-edge bg-surface p-6" accessible>
          {winners.length ? (
            <>
              <View className="flex-row flex-wrap justify-center gap-3">
                {winners.map((p) => (
                  <Avatar key={p.id} uri={p.avatarUrl} name={p.name} size={winners.length > 3 ? "lg" : "hero"} />
                ))}
              </View>
              <AppText variant="title" className="text-center">
                {copy.games.takes(winners.map((p) => p.name).join(", "), winners.length > 1, oneOf(game))}
              </AppText>
              <AppText variant="caption">{copy.games.votes(Math.max(...Object.values(game.tally)))}</AppText>
            </>
          ) : (
            <AppText>{copy.games.nobodyVoted}</AppText>
          )}
        </Animated.View>
      ) : (
        <>
          {plays ? (
            <AppText variant="caption" className="text-center">
              {mine ? copy.games.lockedIn : copy.games.tapAFace}
            </AppText>
          ) : null}
          <View className="flex-row flex-wrap justify-center gap-x-2 gap-y-3" accessibilityRole="radiogroup">
            {players.map((p) => (
              <AnimatedPressable
                key={p.id}
                accessibilityRole="radio"
                accessibilityLabel={p.name}
                accessibilityState={{ checked: mine === p.id, disabled: !plays }}
                disabled={!plays || answer.busy}
                isStatus
                haptic="light"
                onPress={() => answer.run(p.id)}
                className="w-[84px] items-center gap-1"
              >
                <View className={cn("rounded-full border-[3px] p-0.5", mine === p.id ? "border-brand" : "border-transparent")}>
                  <Avatar uri={p.avatarUrl} name={p.name} size="lg" />
                </View>
                <AppText variant={mine === p.id ? "captionMedium" : "caption"} numberOfLines={1}>
                  {p.name}
                </AppText>
              </AnimatedPressable>
            ))}
          </View>
        </>
      )}
    </>
  );
}

function RatherRound(props: RoundProps) {
  const { game, userId, mine } = props;
  const answer = useAnswer(props);
  const pair = pairOf(game);
  const { a = 0, b = 0 } = game.tally;
  const shown = game.phase === "show";
  const fewer = fewerSide(game.tally);
  const plays = game.players.includes(userId) && !shown;
  return (
    <>
      <AppText variant="title" accessibilityRole="header">
        {copy.games.rather}
      </AppText>
      <View className="gap-3" accessibilityRole="radiogroup">
        {(["a", "b"] as const).map((choice, i) => (
          <Side
            key={`${game.round}${choice}`}
            label={pair[i]!}
            picked={mine === choice}
            share={shown ? (choice === "a" ? a : b) / Math.max(1, a + b) : null}
            onPress={plays ? () => answer.run(choice) : undefined}
          />
        ))}
      </View>
      {shown ? (
        <AppText variant="bodySemibold" className="text-center" accessibilityLiveRegion="polite">
          {a + b === 0
            ? copy.games.nobodyAnswered
            : !fewer.length
              ? copy.games.allAgree
              : fewer.length > 1
                ? copy.games.tie(oneOf(game))
                : `${pair[fewer[0] === "a" ? 0 : 1]}: ${copy.games.fewerTakes(oneOf(game))}`}
        </AppText>
      ) : plays ? (
        <AppText variant="caption" className="text-center">
          {mine ? copy.games.lockedIn : copy.games.secret}
        </AppText>
      ) : null}
    </>
  );
}

function KingsRound({ game, players, userId }: RoundProps) {
  const { palette } = useTheme();
  const { rank, suit, red, rule } = kingsCard(game);
  // Suits are red and black on white, in every look.
  const ink = red ? palette.card.red : palette.card.black;
  const corner = (
    <View className="items-center">
      <AppText variant="heading" style={{ color: ink }}>
        {rank}
      </AppText>
      <AppText variant="body" style={{ color: ink }}>
        {suit}
      </AppText>
    </View>
  );
  return (
    <>
      <AppText variant="heading" className="text-center">
        {game.turnId === userId ? copy.games.youDrew : copy.games.cardOf(nameOf(players, game.turnId))}
      </AppText>
      <Animated.View
        key={game.round}
        entering={FlipInEasyY.duration(duration.door)}
        accessible
        accessibilityLabel={copy.games.card(rank, suit)}
        className="h-[252px] w-[180px] justify-between self-center rounded-lg p-3.5"
        style={{ backgroundColor: palette.card.paper }}
      >
        <View className="self-start">{corner}</View>
        <AppText style={{ color: ink, fontSize: 76, lineHeight: 92 }} className="text-center" maxFontSizeMultiplier={1}>
          {suit}
        </AppText>
        <View className="rotate-180 self-end">{corner}</View>
      </Animated.View>
      <View className="gap-1" accessible accessibilityLiveRegion="polite">
        <AppText variant="title" className="text-center">
          {rule.title}
        </AppText>
        <AppText className="text-center">{rule.text}</AppText>
        <AppText variant="caption" className="text-center">
          {copy.games.oneIs(oneOf(game))}
        </AppText>
      </View>
    </>
  );
}

function PhoneRound({ eventId, game, players, userId }: RoundProps) {
  const [lit, setLit] = useState(false);
  const deals = game.dealerId === userId;
  const starter = nameOf(players, game.turnId);
  const prompt = promptOf(game) ?? "";
  const boom = useAction(() => getApi().showRound(eventId, {}), { title: copy.games.couldntDoThat });
  if (game.phase === "show") {
    return (
      <Animated.View entering={arrive.pop} className="items-center gap-3 rounded-xl border border-edge bg-surface p-8" accessible accessibilityLiveRegion="assertive">
        <Icon name="hot" size={72} strokeWidth={1.5} />
        <AppText variant="title" className="text-center">
          {copy.games.boom}
        </AppText>
        <AppText className="text-center">{copy.games.boomNote(oneOf(game))}</AppText>
      </Animated.View>
    );
  }
  if (deals && lit) return <HotPhone prompt={prompt} failed={!!boom.error} onBoom={() => boom.run()} />;
  return (
    <>
      <PromptCard game={game} above={copy.games.nameOne}>
        {prompt}
      </PromptCard>
      <AppText variant="heading" className="text-center">
        {game.turnId === userId ? copy.games.youStart : copy.games.startsWith(starter)}
      </AppText>
      {deals ? (
        <Button title={copy.games.lightIt} icon="timer" size="lg" fullWidth onPress={() => setLit(true)} />
      ) : (
        <AppText variant="caption" className="text-center">
          {copy.games.watchThePhone(nameOf(players, game.dealerId))}
        </AppText>
      )}
    </>
  );
}

const ROUNDS = { truth: TruthRound, never: NeverRound, likely: LikelyRound, rather: RatherRound, kings: KingsRound, phone: PhoneRound };

export function Round(props: RoundProps) {
  const Kind = ROUNDS[props.game.kind];
  return (
    <View className="gap-6">
      {/* A new round starts from nothing, like the timer of the hot phone. */}
      <Kind key={props.game.kind === "phone" ? props.game.round : props.game.kind} {...props} />
    </View>
  );
}
