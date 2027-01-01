import type { IconName } from "@/components/icons/glyphs";
import { copy } from "@/copy";
import type { PaintName } from "@/theme/palette";
import type { Game, GameAnswer, GameKind } from "@/types/models";

/**
 * The party games: what there is to play, which card is up, whose turn it is.
 *
 * Every phone works out the same card from `seed` and `round`, so no text
 * travels and nobody can send one.
 */
export const GAMES: { id: GameKind; icon: IconName; paint: PaintName; /** Fewest players. */ from: number }[] = [
  { id: "truth", icon: "mask", paint: "coral", from: 2 },
  { id: "never", icon: "hot", paint: "lilac", from: 3 },
  { id: "likely", icon: "trophy", paint: "honey", from: 3 },
  { id: "rather", icon: "split", paint: "pool", from: 2 },
  { id: "kings", icon: "cards", paint: "rose", from: 2 },
  { id: "phone", icon: "timer", paint: "pistachio", from: 3 },
];
export const gameOf = (kind: GameKind) => GAMES.find((g) => g.id === kind)!;

/** Seats at a table. The rules say the same. */
export const SEATS = 14;
/** After this long without a new round, anyone may clear the table. */
export const QUIET_MS = 10 * 60_000;
/** Every so many rounds, water first. */
export const WATER_EVERY = 6;
export const isWaterRound = (game: Game): boolean => game.sips && game.round > 0 && game.round % WATER_EVERY === 0;
export const isQuiet = (game: Game, now: number): boolean => now > game.roundAt + QUIET_MS;

/** Everyone answers on their own phone, and the dealer's phone counts. */
export const isAsked = (kind: GameKind): boolean => kind === "never" || kind === "likely" || kind === "rather";

/** 0 to size - 1 in an order that only depends on the seed. */
export function shuffled(size: number, seed: number): number[] {
  let state = seed + 0x6d2b79f5;
  const random = () => {
    state = Math.imul(state ^ (state >>> 15), state | 1);
    state ^= state + Math.imul(state ^ (state >>> 7), state | 61);
    return ((state ^ (state >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: size }, (_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/** No card comes twice before the deck is through. */
function cardAt<T>(deck: readonly T[], game: Pick<Game, "seed" | "round">): T {
  const at = Math.max(0, game.round - 1);
  return deck[shuffled(deck.length, game.seed)[at % deck.length]!]!;
}

/** What is on the card. Null in truth or dare until they have chosen. */
export function promptOf(game: Game): string | null {
  const { decks } = copy.games;
  switch (game.kind) {
    case "truth":
      return game.choice ? cardAt(decks[game.choice], game) : null;
    case "never":
      return cardAt(decks.never, game);
    case "likely":
      return cardAt(decks.likely, game);
    case "phone":
      return cardAt(decks.phone, game);
    default:
      return null;
  }
}
export const pairOf = (game: Game): readonly [string, string] => cardAt(copy.games.decks.rather, game);

export const SUITS = ["♠", "♥", "♦", "♣"] as const;
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
const PACK = Array.from({ length: 52 }, (_, i) => i);
export function kingsCard(game: Game) {
  const card = cardAt(PACK, game);
  const rank = card % 13;
  const suit = SUITS[Math.floor(card / 13)]!;
  return { rank: RANKS[rank]!, suit, red: suit === "♥" || suit === "♦", rule: copy.games.kings[rank]! };
}

/** The bottle never picks the same person twice. Cards and the hot phone go round. */
export function nextTurn(game: Game, present: string[], random = Math.random): string | null {
  const seated = game.players.filter((id) => present.includes(id));
  if (isAsked(game.kind) || !seated.length) return null;
  if (game.kind === "truth") {
    const others = seated.length > 1 ? seated.filter((id) => id !== game.turnId) : seated;
    return others[Math.floor(random() * others.length)]!;
  }
  return seated[(seated.indexOf(game.turnId ?? "") + 1) % seated.length]!;
}

/** Answers of an earlier game stay behind, and its rounds had the same numbers. */
export const isForThisRound = (game: Game, answer: GameAnswer): boolean =>
  answer.round === game.round && answer.at >= game.startedAt;

/** Only answers to this round count, and only votes for somebody who is still there. The rules refuse anything else. */
export function gameTally(game: Game, answers: GameAnswer[]): Record<string, number> {
  const choices = game.kind === "likely" ? game.players : ["a", "b"];
  const tally: Record<string, number> = {};
  for (const answer of answers) {
    const { userId, choice } = answer;
    if (!game.players.includes(userId) || !isForThisRound(game, answer) || !choices.includes(choice)) continue;
    tally[choice] = (tally[choice] ?? 0) + 1;
  }
  return tally;
}

/** Who got the most votes. More than one in a tie, nobody without votes. */
export function mostVoted(tally: Record<string, number>): string[] {
  const top = Math.max(0, ...Object.values(tally));
  return top ? Object.keys(tally).filter((id) => tally[id] === top) : [];
}

/** Would you rather: the side with fewer people takes one. In a tie, both. If all agree, nobody is on that side. */
export function fewerSide(tally: Record<string, number>): ("a" | "b")[] {
  const { a = 0, b = 0 } = tally;
  if (!a || !b) return [];
  return a === b ? ["a", "b"] : a < b ? ["a"] : ["b"];
}
