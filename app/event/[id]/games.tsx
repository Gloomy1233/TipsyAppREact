import { ClockBar } from "@/components/ui/ClockBar";
import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { InfoButton } from "@/components/explain/Explain";
import { GameShelf } from "@/components/games/GameShelf";
import { Round } from "@/components/games/Round";
import { Table } from "@/components/games/Table";
import { Icon } from "@/components/icons/Icon";
import { AppText, Badge, BottomBar, Button, Dialog, EmptyState, Header, LoadError, NotAvailable, Skeleton } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useEvent, useEventMembers, useMyMembership } from "@/hooks/useEvents";
import { useCount, useGame, useMyAnswer, usePlayers, type Player } from "@/hooks/useGame";
import { useNow } from "@/hooks/useNow";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { ForceTheme, useNightTheme } from "@/theme/ThemeProvider";
import type { Game } from "@/types/models";
import { deriveEventState, isEventHost } from "@/utils/eventState";
import { hasExtra } from "@/utils/extras";
import { gameOf, isAsked, isQuiet, isWaterRound, nextTurn, QUIET_MS, SEATS } from "@/utils/games";

const DOUBLE_TAP_MS = 400;

/** Dark like live mode, unless somebody has asked for day. */
export default function GamesScreen() {
  const name = useNightTheme();
  return (
    <ForceTheme name={name}>
      <ClockBar style={name === "dark" ? "light" : "dark"} />
      <Games />
    </ForceTheme>
  );
}

function Games() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useMyUserId();
  const { membership, loading: memberLoading, error: memberError, retry: retryMember } = useMyMembership(id);
  const { event, loading, error, retry } = useEvent(id, !!membership);
  const now = useNow(event?.startsAt ?? 0, event?.endsAt ?? 0);
  const isHost = isEventHost(event, userId);
  const inside = (!!membership || isHost) && !!event && deriveEventState(event, now) === "live";
  const guests = useEventMembers(id, inside);
  const table = useGame(id, inside);
  const players = usePlayers(table.data, guests.members);

  if (event && !memberLoading && !inside) {
    return <NotAvailable title={copy.games.title} message={copy.live.liveModeIsFor} error={memberError} onRetry={retryMember} />;
  }
  if (!event && !loading && !memberLoading) {
    return <NotAvailable title={copy.live.thisPartyIsntHere} message={copy.live.itWasRemovedOr} error={error} onRetry={retry} />;
  }
  if (event && !hasExtra(event, "games")) return <NotAvailable title={copy.games.title} message={copy.features.noGamesHere} />;
  const game = table.data;
  const failed = table.error ?? guests.error;
  return (
    <View className="flex-1 bg-app">
      <Header title={game ? copy.games.kinds[game.kind].name : copy.games.title} subtitle={event?.title} right={<InfoButton topic="games" />} />
      {failed ? (
        <LoadError
          error={failed}
          onRetry={() => {
            table.retry();
            guests.retry();
          }}
        />
      ) : !userId || table.loading || guests.loading ? (
        <View className="gap-4 px-5 pt-4">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </View>
      ) : game ? (
        <AtTheTable eventId={id} userId={userId} game={game} players={players} isHost={isHost} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="px-5 pb-12 pt-2">
          <GameShelf eventId={id} userId={userId} />
        </ScrollView>
      )}
    </View>
  );
}

function AtTheTable({ eventId, userId, game, players, isHost }: { eventId: string; userId: string; game: Game; players: Player[]; isHost: boolean }) {
  const deals = game.dealerId === userId;
  const seated = game.players.includes(userId);
  const asked = isAsked(game.kind);
  const mine = useMyAnswer(eventId, game);
  const counting = deals && asked && game.round > 0 && game.phase === "ask";
  const { tally, answered } = useCount(eventId, game, counting);
  const now = useNow(game.roundAt + QUIET_MS);
  const [ending, setEnding] = useState(false);
  const title = copy.games.couldntDoThat;
  /** The dealer's button does the next thing as soon as the last one shows, and not when the server has heard of it. */
  const until = `${game.round} ${game.phase}`;
  /** Then it does something else, and the second tap of a double tap wasn't meant for that. */
  const changed = useRef({ until, at: 0 });
  useEffect(() => {
    if (changed.current.until !== until) changed.current = { until, at: Date.now() };
  }, [until]);

  const sit = useAction(() => getApi().sitDown(eventId, userId), { title });
  const leave = useAction(() => getApi().leaveTable(eventId, userId), { title });
  const end = useAction(
    async () => {
      await getApi().endGame(eventId);
      setEnding(false);
    },
    { title },
  );
  const next = useAction(
    () => getApi().nextRound(eventId, game.round + 1, nextTurn(game, players.map((p) => p.id))),
    { title, until },
  );
  const show = useAction(() => getApi().showRound(eventId, tally), { title, until });

  const missing = gameOf(game.kind).from - players.length;
  const dealer = players.find((p) => p.id === game.dealerId)?.name ?? copy.games.someone;
  const free = SEATS - game.players.length;

  if (isQuiet(game, now) && !deals) {
    return (
      <EmptyState
        icon="dice"
        title={copy.games.quiet}
        message={copy.games.quietNote}
        actionTitle={copy.games.clear}
        onAction={() => end.run()}
      />
    );
  }

  const canEnd = deals || isHost;
  const waits = game.round > 0 && game.phase === "ask" && game.kind === "phone";
  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="grow gap-5 px-5 pb-8 pt-1">
        <View className="flex-row flex-wrap items-center gap-2">
          {game.round > 0 ? <Badge label={copy.games.round(game.round)} tone="neutral" /> : null}
          <Badge label={deals ? copy.games.youDeal : copy.games.deals(dealer)} tone="neutral" />
          <Badge label={game.sips ? copy.games.forSips : copy.games.forPoints} tone="neutral" />
        </View>
        {isWaterRound(game) && game.phase === "ask" ? (
          <View className="flex-row items-center gap-3 rounded-lg bg-info-soft p-4" accessible>
            <Icon name="water" size={24} />
            <AppText variant="bodyMedium" className="flex-1">
              {copy.games.water}
            </AppText>
          </View>
        ) : null}

        {game.round === 0 ? (
          <>
            <Table players={players}>
              <AppText variant="heading" className="text-center">
                {copy.games.atTheTable(players.length)}
              </AppText>
              <AppText variant="caption" className="text-center">
                {free > 0 ? copy.games.seatsLeft(free) : copy.games.tableIsFull}
              </AppText>
            </Table>
            <AppText className="text-center" accessibilityLiveRegion="polite">
              {deals
                ? missing > 0
                  ? copy.games.waitingForMore(missing)
                  : copy.games.kinds[game.kind].hook
                : copy.games.startsWhenReady(dealer)}
            </AppText>
          </>
        ) : (
          <Round eventId={eventId} game={game} players={players} userId={userId} mine={mine} />
        )}

        <View className="mt-auto flex-row justify-center gap-2 pt-4">
          {seated ? (
            <Button title={copy.games.getUp} variant="ghost" size="sm" loading={leave.busy} onPress={() => leave.run()} />
          ) : null}
          {canEnd ? <Button title={copy.games.end} variant="ghost" size="sm" onPress={() => setEnding(true)} /> : null}
        </View>
      </ScrollView>

      {!seated ? (
        <BottomBar>
          <Button
            title={free > 0 ? copy.games.sitDown : copy.games.tableIsFull}
            size="lg"
            className="flex-1"
            disabled={free <= 0}
            loading={sit.busy}
            onPress={() => sit.run()}
          />
        </BottomBar>
      ) : deals && !waits ? (
        <BottomBar note={counting ? copy.games.answersIn(answered, players.length) : undefined}>
          <Button
            title={
              counting
                ? copy.games.showAnswers
                : game.round === 0
                  ? copy.games.start
                  : game.kind === "truth"
                    ? copy.games.spinAgain
                    : game.kind === "kings"
                      ? copy.games.nextCard
                      : copy.games.nextRound
            }
            size="lg"
            className="flex-1"
            disabled={game.round === 0 && missing > 0}
            loading={counting ? show.busy : next.busy}
            onPress={() => {
              if (Date.now() - changed.current.at < DOUBLE_TAP_MS) return;
              if (counting) show.run();
              else next.run();
            }}
          />
        </BottomBar>
      ) : asked && game.phase === "ask" && game.round > 0 ? (
        <BottomBar>
          <AppText variant="caption" className="flex-1 text-center">
            {copy.games.waitingForDealer(dealer)}
          </AppText>
        </BottomBar>
      ) : null}

      <Dialog
        visible={ending}
        onClose={() => setEnding(false)}
        title={copy.games.endQuestion}
        message={copy.games.endNote}
        confirmTitle={copy.games.end}
        closeTitle={copy.games.keepPlaying}
        onConfirm={() => end.run()}
        loading={end.busy}
        error={end.error}
      />
    </>
  );
}
