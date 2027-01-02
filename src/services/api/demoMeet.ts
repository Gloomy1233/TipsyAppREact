/**
 * Meeting people, on the demo backend. The rules are those of the live server:
 * both run `src/utils/meetRoom.ts`. The others here answer by themselves.
 */
import { AppError } from "@/services/errors";
import type { TipsyEvent } from "@/types/models";
import { MIN_AGE } from "@/utils/age";
import { hasExtra } from "@/utils/extras";
import { emptyRoom, handOver, MeetRefused, step, streetOf, type Meet, type MeetAction, type MeetRoom } from "@/utils/meetRoom";
import { assertCanPlay } from "./checks";
import { refuse, type DemoTools } from "./demoFeatures";
import type { MeetApi } from "./featureTypes";
import type { DemoDb } from "./seed";

/** How long the others take. */
const TAPS_MS = 9000;
const ANSWERS_MS = 5000;
const FREE_MS = 10_000;
const ASKS_MS = 20_000;
/** Here they leave you alone: the last two people at the party, and a table of their own. */
const QUIET = ["e_ending", "e_host_ending"];
/** He always says that he won, and isn't a good sport about it. */
export const SORE_WINNER = "u_marcos";
/** "That's not me." */
const NOT_ME = "u_jay";

export function createDemoMeet(t: DemoTools, listen: Listen, inside: (eventId: string) => () => boolean): MeetApi {
  const rowOf = (eventId: string) => t.db().rooms.find((r) => r.id === eventId);
  /** When I started to look, and how often somebody has asked me. Only for the others' timing. A city that starts again knows nothing of it. */
  const asks = new WeakMap<DemoDb, Map<string, { since: number; times: number }>>();
  let lastTick = 0;

  function run(event: TipsyEvent, userId: string, action: MeetAction) {
    play(t, event.id, userId, action);
    t.notify("meet");
  }

  /**
   * The same, by one of the others. The rules can say no to them too: one of us
   * is in a duel by then. On live that stays on their phone, and so it does here.
   */
  function theirs(event: TipsyEvent, userId: string, action: MeetAction): boolean {
    try {
      run(event, userId, action);
      return true;
    } catch (error) {
      if (error instanceof AppError) return false;
      throw error;
    }
  }

  /** The others, once a second. Two screens may be looking. */
  function others(eventId: string) {
    const now = Date.now();
    const me = t.me();
    const event = t.eventOf(eventId);
    const room = rowOf(eventId);
    if (!me || !event || !room || Math.abs(now - lastTick) < 950) return;
    lastTick = now;
    const mine = Object.values(room.meets).filter((m) => m.userIds.includes(me) && m.endsAt > now);
    const themOf = (m: Meet) => m.userIds.find((id) => id !== me)!;
    for (const m of mine) {
      const them = themOf(m);
      if (!room.players[them]?.in) continue;
      if (m.kind === "pair" && m.state === "open" && !m.answers[them] && now - m.at > TAPS_MS)
        return void theirs(event, them, { do: "picture", meetId: m.id, picture: m.pictures[me]! });
      if (m.state === "asked" && m.userIds[1] === them && now - m.at > ANSWERS_MS)
        return void theirs(event, them, { do: "answer", meetId: m.id, yes: m.kind === "duel" || them !== NOT_ME });
      if (m.kind === "duel" && m.state === "open" && m.answers[me] && !m.answers[them])
        return void theirs(event, them, { do: "won", meetId: m.id, winnerId: them === SORE_WINNER ? them : m.answers[me]! });
    }
    const player = room.players[me];
    if (!player?.in) return;
    // Two who were talking are done, and one of them is free for me.
    if (player.lookingAt && player.nobody === "busy" && now - player.lookingAt > FREE_MS) {
      const pair = Object.values(room.meets).find((m) => m.kind === "pair" && !m.userIds.includes(me) && m.state === "open");
      if (!pair) return;
      const [a, b] = pair.userIds as [string, string];
      for (const [id, them] of [[a, b], [b, a]] as const)
        if (!pair.answers[id]) theirs(event, id, { do: "picture", meetId: pair.id, picture: pair.pictures[them]! });
      return;
    }
    if (QUIET.includes(eventId)) return;
    const asked = asks.get(t.db()) ?? new Map<string, { since: number; times: number }>();
    asks.set(t.db(), asked);
    const times = asked.get(eventId) ?? { since: now, times: 0 };
    asked.set(eventId, times);
    const by = Object.keys(room.players).find(
      (id) => id !== me && room.players[id]!.in && !t.blockedBetween(id, me) && !mine.some((m) => m.userIds.includes(id)),
    );
    if (times.times < 2 && by && now - times.since > ASKS_MS * (1 + times.times * 2)) {
      const came = theirs(event, by, times.times ? { do: "duel", userId: me, card: 2 } : { do: "face", userId: me, square: 4 });
      asked.set(eventId, { since: now, times: times.times + (came ? 1 : 0) });
    }
  }

  return {
    subscribeMyMeeting(eventId, userId, cb, onError) {
      const send = () => {
        const player = rowOf(eventId)?.players[userId];
        if (!player) return cb(null);
        const { in: playing, as, wish, clue, lookingAt, nobody, lights } = player;
        cb({ in: playing, as, wish, clue, lookingAt, nobody, lights });
      };
      return listen(["meet"], inside(eventId), send, onError);
    },

    subscribeMeets(eventId, userId, cb, onError) {
      const send = () =>
        cb(t.db().meets.filter((m) => m.eventId === eventId && m.userIds.includes(userId) && !t.blockedBetween(...(m.userIds as [string, string]))));
      const stop = listen(["meet", "blocks"], inside(eventId), send, onError);
      const timer = setInterval(() => others(eventId), 500);
      return () => {
        clearInterval(timer);
        stop();
      };
    },

    subscribeStreet(eventId, cb, onError) {
      const send = () => {
        const room = rowOf(eventId);
        if (!room) return cb(null);
        const { lights, people } = streetOf(room);
        cb({ lights, people: people.filter((p) => !t.blockedBetween(p.userId, t.me())) });
      };
      return listen(["meet", "blocks"], inside(eventId), send, onError);
    },

    async meet(eventId, userId, move) {
      await t.wait();
      const event = t.eventOf(eventId);
      if (!event) throw refuse("no-event");
      const me = t.getUser(userId);
      // Leaving is always possible.
      if (move.do !== "leave") {
        assertCanPlay(event);
        if (!hasExtra(event, "meet")) throw refuse("meet-off");
        const member = t.db().members.find((m) => m.eventId === eventId && m.userId === userId);
        if (!t.isHost(event, userId) && !member?.checkedInAt) throw refuse("meet-not-here");
        if (me.age === null) throw refuse("age-needed");
        if (me.age < MIN_AGE) throw refuse("meet-adults");
      }
      run(event, userId, move.do === "join" ? { ...move, name: me.displayName, avatarUrl: me.avatarUrl } : move);
    },
  };
}

type Listen = (topics: ("meet" | "blocks")[], allowed: () => boolean, send: () => void, onError?: (error: Error) => void) => () => void;

/** They are gone from the party, or from Tipsy. */
export function leaveRooms(t: Tools, userId: string, eventId?: string) {
  for (const row of t.db().rooms) {
    if ((eventId && row.id !== eventId) || !row.players[userId]) continue;
    play(t, row.id, userId, { do: "leave" });
  }
}

type Tools = Pick<DemoTools, "db" | "uid" | "blockedBetween">;

/** What the function `meet` does on the server. */
function play(t: Tools, eventId: string, userId: string, action: MeetAction) {
  const db = t.db();
  const { id: _, ...room } = db.rooms.find((r) => r.id === eventId) ?? { id: eventId, ...emptyRoom() };
  const blockedOf = (id: string) => Object.keys(room.players).filter((x) => t.blockedBetween(id, x));
  const friends = db.friendships.filter((f) => f.status === "accepted" && f.userIds.includes(userId)).flatMap((f) => f.userIds);
  let next: MeetRoom;
  try {
    next = step(room, userId, action, { now: Date.now(), random: Math.random, blocked: blockedOf(userId), friends, newId: t.uid }, blockedOf);
  } catch (error) {
    throw error instanceof MeetRefused ? refuse(error.reason) : error;
  }
  const { changed, gone } = handOver(room, next);
  const fresh = new Set([...gone, ...changed.map((m) => m.id)]);
  db.rooms = [...db.rooms.filter((r) => r.id !== eventId), { id: eventId, ...next }];
  db.meets = [...db.meets.filter((m) => !fresh.has(m.id)), ...changed.map((m) => ({ ...m, eventId }))];
}
