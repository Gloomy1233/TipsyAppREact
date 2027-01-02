import fs from "node:fs";
import path from "node:path";
import {
  emptyRoom,
  fits,
  LOOKING_MS,
  MeetRefused,
  PAIR_MS,
  pairOf,
  step,
  streetOf,
  type MeetAction,
  type MeetAs,
  type MeetContext,
  type MeetRoom,
  type MeetWish,
} from "@/utils/meetRoom";

let now = 1_000_000;
let ids = 0;
const ctx = (more: Partial<MeetContext> = {}): MeetContext => ({
  now,
  random: () => 0.5,
  blocked: [],
  newId: () => `m${++ids}`,
  ...more,
});
const join = (as: MeetAs = "unsaid", wish: MeetWish = "everyone"): MeetAction => ({ do: "join", as, wish, clue: null, name: as, avatarUrl: null });
const roomOf = (people: Record<string, MeetAction>): MeetRoom =>
  Object.entries(people).reduce((room, [id, action]) => step(room, id, action, ctx()), emptyRoom());
const find = (room: MeetRoom, id: string, more?: Partial<MeetContext>) => step(room, id, { do: "find" }, ctx(more));
const why = (run: () => unknown) => {
  try {
    run();
  } catch (e) {
    if (e instanceof MeetRefused) return e.reason;
    throw e;
  }
  return null;
};

beforeEach(() => {
  now = 1_000_000;
  ids = 0;
});

test("the phone and the server run the same lines", () => {
  const read = (file: string) => fs.readFileSync(path.join(__dirname, "../..", file), "utf8").replaceAll("\r\n", "\n");
  expect(read("firebase/functions/src/meetRoom.ts")).toBe(read("src/utils/meetRoom.ts"));
});

test.each<[MeetAs, MeetWish, MeetAs, MeetWish, boolean]>([
  ["man", "women", "woman", "men", true],
  ["man", "women", "woman", "everyone", true],
  ["man", "women", "woman", "women", false],
  ["man", "women", "man", "everyone", false],
  ["woman", "women", "woman", "women", true],
  ["nonbinary", "everyone", "woman", "everyone", true],
  ["nonbinary", "everyone", "woman", "men", false],
  ["unsaid", "everyone", "man", "women", false],
  ["unsaid", "everyone", "unsaid", "everyone", true],
])("a %s who wants %s and a %s who wants %s: %s", (as1, wish1, as2, wish2, expected) => {
  const { players } = roomOf({ a: join(as1, wish1), b: join(as2, wish2) });
  expect(fits(players.a!, "a", players.b!, "b")).toBe(expected);
  expect(fits(players.b!, "b", players.a!, "a")).toBe(expected);
});

test("two people find each other's picture, and a window goes on", () => {
  let room = find(roomOf({ a: join(), b: join() }), "a");
  const pair = pairOf(room, "b", now)!;
  expect(pair.userIds).toEqual(["a", "b"]);
  expect(pair.pictures.a).not.toBe(pair.pictures.b);
  expect(why(() => step(room, "a", { do: "picture", meetId: pair.id, picture: pair.pictures.a! }, ctx()))).toBe("meet-wrong-picture");
  room = step(room, "a", { do: "picture", meetId: pair.id, picture: pair.pictures.b! }, ctx());
  expect(room.lights).toBe(0);
  room = step(room, "b", { do: "picture", meetId: pair.id, picture: pair.pictures.a! }, ctx());
  expect(room.meets[pair.id]).toMatchObject({ state: "done", lit: true });
  expect(streetOf(room)).toMatchObject({ lights: 1, people: [{ lights: 1 }, { lights: 1 }] });
});

test("nobody is sent to the same person twice, also after leaving and coming back", () => {
  let room = find(roomOf({ a: join(), b: join() }), "a");
  room = step(room, "a", { do: "skip", meetId: pairOf(room, "a", now)!.id }, ctx());
  expect(pairOf(room, "b", now)).toBeNull();
  room = find(step(step(room, "b", { do: "leave" }, ctx()), "b", join(), ctx()), "a");
  expect(pairOf(room, "a", now)).toBeNull();
  expect(room.players.a).toMatchObject({ nobody: "none" });
});

test("who was skipped finds no trace of it", () => {
  const room = find(roomOf({ a: join(), b: join() }), "a");
  const { id } = pairOf(room, "a", now)!;
  const skipped = step(room, "a", { do: "skip", meetId: id }, ctx());
  const left = step(room, "a", { do: "leave" }, ctx());
  now += PAIR_MS + 1;
  const late = step(room, "b", { do: "stop" }, ctx());
  expect(skipped.meets).toEqual({});
  expect(left.meets).toEqual({});
  expect(late.meets).toEqual({});
  expect(skipped.players.b).toEqual(left.players.b);
  expect(late.players.b).toEqual(left.players.b);
});

test("nobody I blocked or who blocked me", () => {
  const room = find(roomOf({ a: join(), b: join() }), "a", { blocked: ["b"] });
  expect(room.meets).toEqual({});
  expect(why(() => step(room, "a", { do: "duel", userId: "b", card: 1 }, ctx({ blocked: ["b"] })))).toBe("meet-gone");
});

test("odd numbers: the third waits, and is served as soon as somebody is free", () => {
  let room = find(roomOf({ a: join(), b: join(), c: join() }), "a", { random: () => 0 });
  const [, partner] = pairOf(room, "a", now)!.userIds;
  const third = partner === "b" ? "c" : "b";
  room = find(room, third);
  expect(room.players[third]).toMatchObject({ nobody: "busy", lookingAt: now });
  room = step(room, "a", { do: "skip", meetId: pairOf(room, "a", now)!.id }, ctx());
  expect(pairOf(room, third, now)).not.toBeNull();
});

test("who waits keeps their wishes: a blocked person isn't served to them either", () => {
  let room = find(roomOf({ a: join() }), "a");
  room = step(room, "b", join(), ctx(), (id) => (id === "a" ? ["b"] : []));
  expect(room.meets).toEqual({});
  room = step(room, "c", join(), ctx(), (id) => (id === "a" ? ["b"] : []));
  expect(pairOf(room, "a", now)?.userIds).toEqual(["a", "c"]);
});

test("after three minutes nobody is served to somebody who put the phone away", () => {
  const room = find(roomOf({ a: join() }), "a");
  now += LOOKING_MS + 1;
  expect(step(room, "b", join(), ctx()).meets).toEqual({});
});

test("whoever waits comes first, and friends come last", () => {
  let room = roomOf({ a: join("woman", "women"), b: join("man"), c: join("man"), d: join("man") });
  room = find(room, "c");
  // c found b or d: the two who are left over, and d is a friend.
  const taken = pairOf(room, "c", now)!.userIds[1]!;
  const free = ["b", "d"].find((id) => id !== taken)!;
  room = step(room, "e", join("man"), ctx());
  room = step(room, "f", join("man"), ctx({ friends: [free] }));
  room = find(room, "f", { friends: [free] });
  expect(pairOf(room, "f", now)?.userIds).toEqual(["f", "e"]);
});

test("a face for a square: yes lights a window, no gives the square back", () => {
  let room = roomOf({ a: join(), b: join() });
  room = step(room, "a", { do: "face", userId: "b", square: 4 }, ctx());
  const first = Object.values(room.meets)[0]!;
  expect(why(() => step(room, "a", { do: "face", userId: "b", square: 5 }, ctx()))).toBe("meet-asked");
  expect(why(() => step(room, "a", { do: "answer", meetId: first.id, yes: true }, ctx()))).toBe("meet-gone");
  const no = step(room, "b", { do: "answer", meetId: first.id, yes: false }, ctx());
  expect(no.meets[first.id]).toMatchObject({ state: "no" });
  const yes = step(room, "b", { do: "answer", meetId: first.id, yes: true }, ctx());
  expect(yes.lights).toBe(1);
  expect(why(() => step(room, "a", { do: "face", userId: "b", square: 9 }, ctx()))).toBe("meet-gone");
});

test("a duel: both have to name the same winner", () => {
  let room = roomOf({ a: join(), b: join() });
  room = step(room, "a", { do: "duel", userId: "b", card: 3 }, ctx());
  const { id } = Object.values(room.meets)[0]!;
  expect(why(() => step(room, "a", { do: "won", meetId: id, winnerId: "a" }, ctx()))).toBe("meet-gone");
  room = step(room, "b", { do: "answer", meetId: id, yes: true }, ctx());
  room = step(room, "a", { do: "won", meetId: id, winnerId: "a" }, ctx());
  const fight = step(room, "b", { do: "won", meetId: id, winnerId: "b" }, ctx());
  expect(fight.meets[id]).toMatchObject({ state: "open", answers: {}, clash: true });
  const over = step(room, "b", { do: "won", meetId: id, winnerId: "a" }, ctx());
  expect(over.meets[id]).toMatchObject({ state: "done", winnerId: "a", lit: true });
});

test("two friends can't light the street alone", () => {
  let room = roomOf({ a: join(), b: join() });
  for (let i = 0; i < 3; i++) {
    room = step(room, "a", { do: "duel", userId: "b", card: i }, ctx());
    const { id } = Object.values(room.meets).find((m) => m.state === "asked")!;
    room = step(room, "b", { do: "answer", meetId: id, yes: true }, ctx());
    room = step(room, "a", { do: "won", meetId: id, winnerId: null }, ctx());
    room = step(room, "b", { do: "won", meetId: id, winnerId: null }, ctx());
  }
  expect(room.lights).toBe(1);
  expect(room.players.a!.lights).toBe(1);
});

test("four questions at a time, and a wish is forgotten on the way out", () => {
  let room = roomOf({ a: join("woman", "men"), b: join(), c: join(), d: join(), e: join(), f: join() });
  for (const [i, id] of ["b", "c", "d", "e"].entries()) room = step(room, "a", { do: "face", userId: id, square: i }, ctx());
  expect(why(() => step(room, "a", { do: "face", userId: "f", square: 5 }, ctx()))).toBe("meet-enough");
  room = step(room, "a", { do: "leave" }, ctx());
  expect(room.players.a).toMatchObject({ in: false, as: "unsaid", wish: "everyone", clue: null });
  expect(room.meets).toEqual({});
  expect(why(() => find(room, "a"))).toBe("meet-not-in");
});
