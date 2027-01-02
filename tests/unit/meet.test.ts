/** What the screens make of a room. */
import { copy } from "@/copy";
import { boardOf, cardOf, houseOf, inRow, peopleMet, squaresOf } from "@/utils/meet";
import type { Meet } from "@/utils/meetRoom";

const NOW = 1_000_000;
const meet = (more: Partial<Meet>): Meet => ({
  id: Math.random().toString(36),
  kind: "face",
  userIds: ["me", "zoe"],
  people: { me: { name: "Me", avatarUrl: null, clue: null }, zoe: { name: "Zoe K", avatarUrl: null, clue: null } },
  card: 0,
  pictures: {},
  answers: {},
  clash: false,
  state: "done",
  winnerId: null,
  lit: true,
  at: NOW,
  endsAt: NOW + 1000,
  ...more,
});

test("nine different squares, the same all night, others for somebody else", () => {
  const card = squaresOf("e1", "me");
  expect(new Set(card).size).toBe(9);
  expect(squaresOf("e1", "me")).toEqual(card);
  expect(squaresOf("e1", "zoe")).not.toEqual(card);
});

test("a square is free, asked or found, and a wrong guess makes it free again", () => {
  const card = cardOf("e1", "me", [meet({ card: 0 }), meet({ card: 1, state: "asked" }), meet({ card: 2, state: "no" }), meet({ card: 3, state: "asked", endsAt: NOW - 1 })], NOW);
  expect(card.map((s) => s.state).slice(0, 4)).toEqual(["found", "asked", "free", "free"]);
  // Somebody else's square isn't mine.
  expect(cardOf("e1", "zoe", [meet({})], NOW)[0]!.state).toBe("free");
});

test("rows of three count in every direction", () => {
  const card = cardOf("e1", "me", [0, 4, 8].map((n) => meet({ card: n })), NOW);
  expect([...inRow(card)].sort()).toEqual([0, 4, 8]);
  expect(inRow(cardOf("e1", "me", [0, 1].map((n) => meet({ card: n })), NOW)).size).toBe(0);
});

test("a house stays full until the first window of the next one", () => {
  expect([0, 1, 12, 13, 27].map(houseOf)).toEqual([
    { number: 1, lit: 0 },
    { number: 1, lit: 1 },
    { number: 1, lit: 12 },
    { number: 2, lit: 1 },
    { number: 3, lit: 3 },
  ]);
});

test("the board: five and me, and the same number is the same place", () => {
  const people = ["a", "b", "c", "d", "e", "f", "me", "z"].map((userId, i) => ({ userId, name: userId, avatarUrl: null, lights: [9, 7, 7, 5, 4, 3, 1, 0][i]! }));
  const board = boardOf({ lights: 20, people }, "me");
  expect(board.map((p) => [p.userId, p.place])).toEqual([["a", 1], ["b", 2], ["c", 2], ["d", 4], ["e", 5], ["me", 7]]);
  // Whoever met nobody yet isn't last: they aren't on it.
  expect(boardOf({ lights: 20, people }, "z").map((p) => p.userId)).not.toContain("z");
});

test("whoever I met is on the list once, the latest first", () => {
  const people = { me: { name: "Me", avatarUrl: null, clue: null }, leo: { name: "Leo", avatarUrl: null, clue: null } };
  const met = peopleMet([meet({ at: 1 }), meet({ at: 3, kind: "duel" }), meet({ at: 2, userIds: ["leo", "me"], people }), meet({ state: "asked", userIds: ["me", "x"] })], "me");
  expect(met.map((p) => [p.id, p.how])).toEqual([["zoe", "duel"], ["leo", "face"]]);
});

test("nothing in the decks is about drinking, touching or undressing", () => {
  const { pair, squares, duels } = copy.meet.decks;
  const all = [...pair, ...squares, ...duels.flatMap((d) => [d.title, d.how])].join(" ");
  expect(all).not.toMatch(/\b(drink|drunk|sip|shot|beer|wine|kiss|hug|touch|strip|naked|sexy|crush|ex)\b/i);
  expect(new Set(pair).size).toBe(pair.length);
  expect(new Set(squares).size).toBe(squares.length);
});
