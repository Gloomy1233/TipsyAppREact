/** Which card, whose turn and who takes one: the same on every phone. */
import { copy } from "@/copy";
import type { Game } from "@/types/models";
import { fewerSide, gameTally, isQuiet, isWaterRound, kingsCard, mostVoted, nextTurn, pairOf, promptOf, QUIET_MS, shuffled } from "@/utils/games";

const game = (x: Partial<Game> = {}): Game => ({
  kind: "likely",
  sips: false,
  seed: 7,
  round: 1,
  phase: "ask",
  turnId: null,
  choice: null,
  tally: {},
  players: ["ann", "bob", "cat"],
  dealerId: "ann",
  startedAt: 0,
  roundAt: 0,
  ...x,
});

test("the same seed gives every phone the same order, and another seed another one", () => {
  expect(shuffled(52, 7)).toEqual(shuffled(52, 7));
  expect(shuffled(52, 7)).not.toEqual(shuffled(52, 8));
  for (const seed of [0, 1, 999_999]) expect([...shuffled(52, seed)].sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, i) => i));
});

test("no card comes twice before the deck is through", () => {
  const { decks } = copy.games;
  const cards = (kind: Game["kind"], n: number, choice: Game["choice"] = null) =>
    new Set(Array.from({ length: n }, (_, i) => promptOf(game({ kind, choice, round: i + 1 })))).size;
  expect(cards("never", decks.never.length)).toBe(decks.never.length);
  expect(cards("likely", decks.likely.length + 5)).toBe(decks.likely.length);
  expect(cards("phone", decks.phone.length)).toBe(decks.phone.length);
  expect(cards("truth", decks.truth.length, "truth")).toBe(decks.truth.length);
  expect(new Set(decks.rather.map((_, i) => pairOf(game({ kind: "rather", round: i + 1 })))).size).toBe(decks.rather.length);
  const pack = Array.from({ length: 52 }, (_, i) => kingsCard(game({ kind: "kings", round: i + 1 })));
  expect(new Set(pack.map((c) => c.rank + c.suit)).size).toBe(52);
  expect(pack.every((c) => c.rule.text && c.red === "♥♦".includes(c.suit))).toBe(true);
});

test("truth or dare has no card until they have chosen", () => {
  expect(promptOf(game({ kind: "truth" }))).toBeNull();
  expect(copy.games.decks.dare).toContain(promptOf(game({ kind: "truth", choice: "dare" })));
});

test("the bottle never points at the same person twice, cards go round", () => {
  const all = ["ann", "bob", "cat"];
  for (const r of [0, 0.4, 0.99]) expect(nextTurn(game({ kind: "truth", turnId: "bob" }), all, () => r)).not.toBe("bob");
  expect(nextTurn(game({ kind: "truth", players: ["ann"], turnId: "ann" }), all)).toBe("ann");
  expect(nextTurn(game({ kind: "kings" }), all)).toBe("ann");
  expect(nextTurn(game({ kind: "kings", turnId: "cat" }), all)).toBe("ann");
  // Bob has left the party, but is still on the list of the table.
  expect(nextTurn(game({ kind: "phone", turnId: "ann" }), ["ann", "cat"])).toBe("cat");
  expect(nextTurn(game({ kind: "likely" }), all)).toBeNull();
});

test("only answers to this round, from and for people at the table, count", () => {
  const a = (userId: string, choice: string, round = 1) => ({ userId, choice, round, at: 0 });
  expect(gameTally(game(), [a("ann", "bob"), a("bob", "bob"), a("cat", "dan"), a("dan", "ann"), a("cat", "ann", 0)])).toEqual({ bob: 2 });
  expect(mostVoted({ ann: 2, bob: 2, cat: 1 })).toEqual(["ann", "bob"]);
  expect(mostVoted({})).toEqual([]);
  expect(fewerSide({ a: 3, b: 1 })).toEqual(["b"]);
  // Nobody is on the other side, so nobody takes one.
  expect(fewerSide({ b: 1 })).toEqual([]);
  expect(fewerSide({ a: 2, b: 2 })).toEqual(["a", "b"]);
});

test("what was answered in the game before doesn't count in this one", () => {
  // Ending a game leaves the answers behind, and its rounds have the same numbers.
  const before = { userId: "bob", round: 1, choice: "ann", at: 999 };
  const since = { userId: "cat", round: 1, choice: "a", at: 1000 };
  expect(gameTally(game({ kind: "never", startedAt: 1000 }), [before, since])).toEqual({ a: 1 });
  // The rules only take "a" and "b" here. Anything else, and the dealer could never show the answers.
  expect(gameTally(game({ kind: "rather" }), [{ userId: "bob", round: 1, choice: "ann", at: 5 }])).toEqual({});
});

test("water every sixth round, only with sips, and quiet after ten minutes", () => {
  expect([0, 5, 6, 12].map((round) => isWaterRound(game({ sips: true, round })))).toEqual([false, false, true, true]);
  expect(isWaterRound(game({ round: 6 }))).toBe(false);
  expect(isQuiet(game(), QUIET_MS)).toBe(false);
  expect(isQuiet(game(), QUIET_MS + 1)).toBe(true);
});
