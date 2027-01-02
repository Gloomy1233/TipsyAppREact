/**
 * Meeting people at a party: who plays, who was sent to whom, and what came of it.
 *
 * One room for each party, and pure functions that turn it into the next one.
 * The demo and the Cloud Functions run the same lines, so this file exists twice,
 * word for word: here and in `firebase/functions/src/meetRoom.ts`. Change one and
 * copy it to the other. A test compares them. It may not import anything.
 *
 * Nobody is ever told that they were skipped: whatever ends early is simply gone.
 */

/** Who somebody says they are. Asked, never guessed, and shown to nobody. */
export type MeetAs = "woman" | "man" | "nonbinary" | "unsaid";
export type MeetWish = "women" | "men" | "everyone";
/** Sent to each other, a face for a square, a duel. */
export type MeetKind = "pair" | "face" | "duel";

export interface MeetPlayer {
  name: string;
  avatarUrl: string | null;
  /** Left the game, or never in it. What they did tonight stays. */
  in: boolean;
  as: MeetAs;
  wish: MeetWish;
  /** "Red shirt, by the window": how the other one finds them. */
  clue: string | null;
  /** Waiting for somebody, since then. */
  lookingAt: number | null;
  /** Why nobody was there: everybody is talking, or nobody is new. */
  nobody: "busy" | "none" | null;
  /** Who they were sent to, or won't be sent to. */
  seen: string[];
  lights: number;
}

export interface Meet {
  id: string;
  kind: MeetKind;
  /** The first one asked. In a pair it means nothing. */
  userIds: string[];
  people: Record<string, { name: string; avatarUrl: string | null; clue: string | null }>;
  /** What to do or find out: a number for a deck. For a face, the square on the card of the one who asked. */
  card: number;
  /** In a pair: which picture each phone shows. The other one has to tap it. */
  pictures: Record<string, number>;
  /** Who has done their part: tapped the picture, or said who won. */
  answers: Record<string, string>;
  /** In a duel: they named different winners, and both say it again. */
  clash: boolean;
  /** "asked" waits for a yes. "no" is only for a face: that wasn't them. */
  state: "asked" | "open" | "done" | "no";
  winnerId: string | null;
  /** Whether a window went on for it. */
  lit: boolean;
  at: number;
  endsAt: number;
}

export interface MeetRoom {
  players: Record<string, MeetPlayer>;
  /** What is going on. What is over is only kept by the two it was about. */
  meets: Record<string, Meet>;
  /** Windows, for the whole party. */
  lights: number;
  /** "kind:a:b" that gave a light already, so that two friends can't light the street alone. */
  lit: string[];
}

export const emptyRoom = (): MeetRoom => ({ players: {}, meets: {}, lights: 0, lit: [] });

const MIN = 60_000;
/** How long somebody waits before they have to ask again. */
export const LOOKING_MS = 3 * MIN;
/** Time to find each other and talk. It starts again when one of them has tapped. */
export const PAIR_MS = 20 * MIN;
/** How long a question waits for an answer. */
export const ASK_MS = 10 * MIN;
export const DUEL_MS = 15 * MIN;
export const PICTURES = 6;
export const SQUARES = 9;
/** A house has twelve windows. Then the next one in the street begins. */
export const WINDOWS = 12;
export const CLUE_MAX = 60;
/** Questions one person can have open at a time. */
export const ASKS_MAX = 4;
const PLAYERS_MAX = 300;

/** Why something can't be done. The app has words for each. */
export type MeetRefusal = "meet-full" | "meet-not-in" | "meet-gone" | "meet-wrong-picture" | "meet-asked" | "meet-busy" | "meet-enough";
export class MeetRefused extends Error {
  constructor(readonly reason: MeetRefusal) {
    super(reason);
  }
}
const refuse = (reason: MeetRefusal): never => {
  throw new MeetRefused(reason);
};

export type MeetAction =
  | { do: "join"; as: MeetAs; wish: MeetWish; clue: string | null; name: string; avatarUrl: string | null }
  | { do: "leave" }
  | { do: "find" }
  | { do: "stop" }
  | { do: "skip"; meetId: string }
  | { do: "picture"; meetId: string; picture: number }
  | { do: "face"; userId: string; square: number }
  | { do: "duel"; userId: string; card: number }
  | { do: "answer"; meetId: string; yes: boolean }
  | { do: "won"; meetId: string; winnerId: string | null };

/** What the app sends. Name and photo are added where they can be trusted. */
export type MeetMove = Exclude<MeetAction, { do: "join" }> | { do: "join"; as: MeetAs; wish: MeetWish; clue: string | null };

export interface MeetContext {
  now: number;
  /** 0 to 1, as Math.random. */
  random: () => number;
  /** Nobody I blocked and nobody who blocked me. */
  blocked: readonly string[];
  /** They know each other already, so they come last. */
  friends?: readonly string[];
  newId: () => string;
}

const other = (meet: Meet, userId: string) => meet.userIds.find((id) => id !== userId)!;
const wants = (wish: MeetWish, as: MeetAs) => wish === "everyone" || (wish === "women" ? as === "woman" : as === "man");

/** Both would like to meet somebody like the other one, and nobody has sent them to each other before. */
export const fits = (a: MeetPlayer, aId: string, b: MeetPlayer, bId: string): boolean =>
  aId !== bId && a.in && b.in && wants(a.wish, b.as) && wants(b.wish, a.as) && !a.seen.includes(bId) && !b.seen.includes(aId);

/** Sent to somebody right now. */
export const pairOf = (room: MeetRoom, userId: string, now: number): Meet | null =>
  Object.values(room.meets).find((m) => m.kind === "pair" && m.userIds.includes(userId) && m.endsAt > now) ?? null;

const isLooking = (p: MeetPlayer, now: number) => p.lookingAt !== null && now - p.lookingAt < LOOKING_MS;

/** Who comes first: whoever is waiting too, then strangers, then those who met the fewest. */
function partnerFor(room: MeetRoom, userId: string, ctx: MeetContext): string | null {
  const me = room.players[userId]!;
  const rank = (id: string) => {
    const p = room.players[id]!;
    return (isLooking(p, ctx.now) ? 0 : 1000) + (ctx.friends?.includes(id) ? 500 : 0) + Math.min(p.lights, 99);
  };
  const free = Object.keys(room.players)
    .filter((id) => fits(me, userId, room.players[id]!, id) && !ctx.blocked.includes(id) && !pairOf(room, id, ctx.now))
    .map((id) => ({ id, rank: rank(id), luck: ctx.random() }))
    .sort((a, b) => a.rank - b.rank || a.luck - b.luck);
  return free[0]?.id ?? null;
}

const faceOf = (p: MeetPlayer) => ({ name: p.name, avatarUrl: p.avatarUrl, clue: p.clue });

const withPlayer = (room: MeetRoom, userId: string, change: Partial<MeetPlayer>): MeetRoom => ({
  ...room,
  players: { ...room.players, [userId]: { ...room.players[userId]!, ...change } },
});
const withMeet = (room: MeetRoom, meet: Meet): MeetRoom => ({ ...room, meets: { ...room.meets, [meet.id]: meet } });
function withoutMeet(room: MeetRoom, id: string): MeetRoom {
  const { [id]: _, ...meets } = room.meets;
  return { ...room, meets };
}

/** Two people who know of each other from now on. */
const remember = (room: MeetRoom, a: string, b: string): MeetRoom =>
  [[a, b], [b, a]].reduce((r, [me, them]) => {
    const p = r.players[me!];
    return p && !p.seen.includes(them!) ? withPlayer(r, me!, { seen: [...p.seen, them!] }) : r;
  }, room);

function pairUp(room: MeetRoom, a: string, b: string, ctx: MeetContext): MeetRoom {
  const first = Math.floor(ctx.random() * PICTURES);
  const second = (first + 1 + Math.floor(ctx.random() * (PICTURES - 1))) % PICTURES;
  const meet: Meet = {
    id: ctx.newId(),
    kind: "pair",
    userIds: [a, b],
    people: { [a]: faceOf(room.players[a]!), [b]: faceOf(room.players[b]!) },
    card: Math.floor(ctx.random() * 10_000),
    pictures: { [a]: first, [b]: second },
    answers: {},
    clash: false,
    state: "open",
    winnerId: null,
    lit: false,
    at: ctx.now,
    endsAt: ctx.now + PAIR_MS,
  };
  const calm = { lookingAt: null, nobody: null };
  return withMeet(withPlayer(withPlayer(remember(room, a, b), a, calm), b, calm), meet);
}

/** Done: a window goes on, once for each two people and kind. */
function done(room: MeetRoom, meet: Meet, winnerId: string | null = null): MeetRoom {
  const [a, b] = meet.userIds as [string, string];
  const key = [meet.kind, ...[a, b].sort()].join(":");
  const lit = !room.lit.includes(key);
  let next = withMeet(room, { ...meet, state: "done", winnerId, lit });
  if (!lit) return next;
  for (const id of [a, b]) {
    const p = next.players[id];
    if (p) next = withPlayer(next, id, { lights: p.lights + 1 });
  }
  return { ...next, lights: next.lights + 1, lit: [...next.lit, key] };
}

/** What ran out of time is gone. What is done was handed over when it was. */
export function tidy(room: MeetRoom, now: number): MeetRoom {
  const stale = Object.values(room.meets).filter((m) => m.endsAt <= now || m.state === "done" || m.state === "no");
  return stale.reduce((r, m) => withoutMeet(r, m.id), room);
}

const mine = (room: MeetRoom, meetId: string, userId: string, kind?: MeetKind): Meet => {
  const meet = room.meets[meetId];
  if (!meet || !meet.userIds.includes(userId) || (kind && meet.kind !== kind)) return refuse("meet-gone");
  return meet;
};

function ask(room: MeetRoom, userId: string, to: string, kind: "face" | "duel", card: number, ctx: MeetContext): MeetRoom {
  const me = room.players[userId];
  if (!me?.in) return refuse("meet-not-in");
  const them = room.players[to];
  if (!them?.in || to === userId || ctx.blocked.includes(to)) return refuse("meet-gone");
  const open = Object.values(room.meets).filter((m) => m.userIds[0] === userId && m.kind !== "pair");
  if (open.some((m) => m.kind === kind && m.userIds[1] === to)) return refuse("meet-asked");
  if (open.length >= ASKS_MAX) return refuse("meet-enough");
  if (kind === "duel" && Object.values(room.meets).some((m) => m.kind === "duel" && m.userIds.includes(to))) return refuse("meet-busy");
  return withMeet(room, {
    id: ctx.newId(),
    kind,
    userIds: [userId, to],
    people: { [userId]: { ...faceOf(me), clue: null }, [to]: { ...faceOf(them), clue: null } },
    card,
    pictures: {},
    answers: {},
    clash: false,
    state: "asked",
    winnerId: null,
    lit: false,
    at: ctx.now,
    endsAt: ctx.now + ASK_MS,
  });
}

/** Somebody left, or is gone: nothing with them stays open, and the others are told nothing. */
function out(room: MeetRoom, userId: string): MeetRoom {
  const open = Object.values(room.meets).filter((m) => m.userIds.includes(userId));
  const next = open.reduce((r, m) => withoutMeet(r, m.id), room);
  return next.players[userId] ? withPlayer(next, userId, { in: false, lookingAt: null, nobody: null, clue: null, as: "unsaid", wish: "everyone" }) : next;
}

/** Whoever waits gets somebody who has become free. The longest wait comes first. */
function serveWaiting(room: MeetRoom, ctx: MeetContext, blockedOf: (userId: string) => readonly string[]): MeetRoom {
  const waiting = Object.entries(room.players)
    .filter(([id, p]) => p.in && isLooking(p, ctx.now) && !pairOf(room, id, ctx.now))
    .sort(([, a], [, b]) => a.lookingAt! - b.lookingAt!);
  let next = room;
  for (const [id] of waiting) {
    if (pairOf(next, id, ctx.now)) continue;
    const partner = partnerFor(next, id, { ...ctx, blocked: blockedOf(id), friends: [] });
    if (partner) next = pairUp(next, id, partner, ctx);
  }
  return next;
}

function play(room: MeetRoom, userId: string, action: MeetAction, ctx: MeetContext): MeetRoom {
  if (action.do === "leave") return out(room, userId);
  if (action.do === "join") {
    const before: MeetPlayer | undefined = room.players[userId];
    if (!before && Object.keys(room.players).length >= PLAYERS_MAX) return refuse("meet-full");
    const { do: _, clue, ...who } = action;
    return {
      ...room,
      players: {
        ...room.players,
        [userId]: {
          ...(before ?? { lookingAt: null, nobody: null, seen: [], lights: 0 }),
          ...who,
          in: true,
          clue: clue?.trim().slice(0, CLUE_MAX) || null,
        },
      },
    };
  }
  const me = room.players[userId];
  if (!me?.in) return refuse("meet-not-in");

  switch (action.do) {
    case "find": {
      const now = pairOf(room, userId, ctx.now);
      // Blocked in the meantime: neither of them has to sit it out.
      if (now && ctx.blocked.includes(other(now, userId))) return play(withoutMeet(room, now.id), userId, action, ctx);
      if (now) return room;
      const partner = partnerFor(room, userId, ctx);
      if (partner) return pairUp(room, userId, partner, ctx);
      const busy = Object.entries(room.players).some(([id, p]) => fits(me, userId, p, id) && !ctx.blocked.includes(id));
      return withPlayer(room, userId, { lookingAt: ctx.now, nobody: busy ? "busy" : "none" });
    }
    case "stop":
      return withPlayer(room, userId, { lookingAt: null, nobody: null });
    case "skip": {
      const meet = room.meets[action.meetId];
      // Gone already is as good.
      return meet?.userIds.includes(userId) ? withoutMeet(room, meet.id) : room;
    }
    case "picture": {
      const meet = mine(room, action.meetId, userId, "pair");
      if (meet.answers[userId]) return room;
      const them = other(meet, userId);
      if (meet.pictures[them] !== action.picture) return refuse("meet-wrong-picture");
      const next = { ...meet, answers: { ...meet.answers, [userId]: "met" }, endsAt: ctx.now + PAIR_MS };
      return next.answers[them] ? done(room, next) : withMeet(room, next);
    }
    case "face": {
      const square = Math.floor(action.square);
      if (!(square >= 0 && square < SQUARES)) return refuse("meet-gone");
      return ask(room, userId, action.userId, "face", square, ctx);
    }
    case "duel":
      return ask(room, userId, action.userId, "duel", Math.abs(Math.floor(action.card)) % 10_000, ctx);
    case "answer": {
      const meet = mine(room, action.meetId, userId);
      if (meet.state !== "asked" || meet.userIds[1] !== userId) return refuse("meet-gone");
      if (meet.kind === "face") return action.yes ? done(room, meet) : withMeet(room, { ...meet, state: "no" });
      return action.yes ? withMeet(room, { ...meet, state: "open", endsAt: ctx.now + DUEL_MS }) : withoutMeet(room, meet.id);
    }
    case "won": {
      const meet = mine(room, action.meetId, userId, "duel");
      if (meet.state !== "open") return refuse("meet-gone");
      const said = action.winnerId && meet.userIds.includes(action.winnerId) ? action.winnerId : "draw";
      const answers = { ...meet.answers, [userId]: said };
      const theirs = answers[other(meet, userId)];
      // They don't agree: both say it again.
      if (theirs && theirs !== said) return withMeet(room, { ...meet, answers: {}, clash: true, endsAt: ctx.now + DUEL_MS });
      const next = { ...meet, answers, endsAt: ctx.now + DUEL_MS };
      return theirs ? done(room, next, said === "draw" ? null : said) : withMeet(room, next);
    }
  }
}

/**
 * One thing somebody did. Throws `MeetRefused` when it can't be done. Done and
 * refused meets stay in the room until the next step, so that they can be handed over.
 */
export function step(
  room: MeetRoom,
  userId: string,
  action: MeetAction,
  ctx: MeetContext,
  blockedOf: (userId: string) => readonly string[] = () => [],
): MeetRoom {
  const next = play(tidy(room, ctx.now), userId, action, ctx);
  // Somebody may be free now.
  return ["join", "skip", "leave", "picture"].includes(action.do) ? serveWaiting(next, ctx, blockedOf) : next;
}

/** What a screen shows of the street: everybody who plays, and how many windows are on. */
export interface MeetStreet {
  lights: number;
  people: { userId: string; name: string; avatarUrl: string | null; lights: number }[];
}
export const streetOf = (room: MeetRoom): MeetStreet => ({
  lights: room.lights,
  people: Object.entries(room.players)
    .filter(([, p]) => p.in)
    .map(([userId, { name, avatarUrl, lights }]) => ({ userId, name, avatarUrl, lights })),
});

/** What changed for the two it is about. `gone` ended early: nobody gets a reason. */
export function handOver(before: MeetRoom, after: MeetRoom): { changed: Meet[]; gone: string[]; players: string[] } {
  return {
    changed: Object.values(after.meets).filter((m) => before.meets[m.id] !== m),
    gone: Object.values(before.meets)
      .filter((m) => !after.meets[m.id] && (m.state === "asked" || m.state === "open"))
      .map((m) => m.id),
    players: Object.keys(after.players).filter((id) => before.players[id] !== after.players[id]),
  };
}
