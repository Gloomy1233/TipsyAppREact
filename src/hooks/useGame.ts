import { useMemo } from "react";
import { copy } from "@/copy";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { EventMember, Game, GameAnswer } from "@/types/models";
import { gameTally } from "@/utils/games";
import { useSubscription } from "./useSubscription";

const NOBODY: GameAnswer[] = [];

export const useGame = (eventId: string, inside: boolean) =>
  useSubscription<Game | null>(inside ? (cb, onError) => getApi().subscribeGame(eventId, cb, onError) : null, [eventId, inside]);

/** What I answered in this round. An older answer belongs to an older card. */
export function useMyAnswer(eventId: string, game: Game): string | null {
  const userId = useMyUserId();
  const seated = !!userId && game.players.includes(userId);
  const { data } = useSubscription<GameAnswer | null>(
    seated ? (cb, onError) => getApi().subscribeMyAnswer(eventId, userId, cb, onError) : null,
    [eventId, seated, userId],
  );
  return data && data.round === game.round && data.at >= game.startedAt ? data.choice : null;
}

/** The dealer's phone does the counting. */
export function useCount(eventId: string, game: Game, counting: boolean) {
  const { data = NOBODY } = useSubscription<GameAnswer[]>(
    counting ? (cb, onError) => getApi().subscribeAnswers(eventId, cb, onError) : null,
    [eventId, counting, game.dealerId],
  );
  return useMemo(() => {
    const tally = gameTally(game, data);
    return { tally, answered: Object.values(tally).reduce((sum, n) => sum + n, 0) };
  }, [data, game]);
}

export interface Player {
  id: string;
  name: string;
  avatarUrl: string | null;
}

/** Who sits at the table, without people who have left the party. */
export function usePlayers(game: Game | null | undefined, members: EventMember[]): Player[] {
  const userId = useMyUserId();
  return useMemo(
    () =>
      (game?.players ?? []).flatMap((id) => {
        const member = members.find((m) => m.userId === id);
        if (!member) return [];
        const { displayName, avatarUrl } = member.user;
        return [{ id, avatarUrl, name: id === userId ? copy.games.you : displayName.split(" ")[0]! }];
      }),
    [game?.players, members, userId],
  );
}
