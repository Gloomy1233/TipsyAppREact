/**
 * Meeting people at a party. What may happen is decided in `meetRoom.ts`, the same
 * file the app's demo runs. Here it is fed with what can be trusted, and what came
 * out is handed to the people it is about.
 *
 * `events/{id}/private/meet` is the room. Nobody can read it: it knows what everybody
 * is looking for. Out of it come `players/{userId}` (only for themselves),
 * `meets/{meetId}` (only for the two) and `live/street` (for everyone at the party).
 */
import { FieldValue, type DocumentData, type Firestore, type Transaction } from "firebase-admin/firestore";
import { ageProblem, hostsOf, idFrom, isOver, millis, Refused } from "./core";
import {
  CLUE_MAX,
  emptyRoom,
  handOver,
  MeetRefused,
  step,
  streetOf,
  type MeetAction,
  type MeetAs,
  type MeetMove,
  type MeetPlayer,
  type MeetRoom,
  type MeetWish,
} from "./meetRoom";

const ADULT = 18;

const roomRef = (db: Firestore, eventId: string) => db.doc(`events/${eventId}/private/meet`);
const hiddenRef = (db: Firestore, userId: string) => db.doc(`users/${userId}/private/hidden`);
const hiddenIn = (data: DocumentData | undefined): string[] => (data?.ids as string[]) ?? [];

/** Only what the app sends, with nothing added to it. */
export function moveFrom(data: unknown): MeetMove {
  const bad = (): never => {
    throw new Refused("invalid-argument", "bad-request");
  };
  const a = (data ?? {}) as Record<string, unknown>;
  const number = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 10_000 ? value : bad());
  switch (a.do) {
    case "join": {
      const as = (["woman", "man", "nonbinary", "unsaid"] as MeetAs[]).find((x) => x === a.as) ?? bad();
      const wish = (["women", "men", "everyone"] as MeetWish[]).find((x) => x === a.wish) ?? bad();
      const clue = a.clue == null ? null : typeof a.clue === "string" ? a.clue.slice(0, CLUE_MAX) : bad();
      return { do: "join", as, wish, clue };
    }
    case "leave":
    case "find":
    case "stop":
      return { do: a.do };
    case "skip":
      return { do: "skip", meetId: idFrom(a.meetId) };
    case "picture":
      return { do: "picture", meetId: idFrom(a.meetId), picture: number(a.picture) };
    case "face":
      return { do: "face", userId: idFrom(a.userId), square: number(a.square) };
    case "duel":
      return { do: "duel", userId: idFrom(a.userId), card: number(a.card) };
    case "answer":
      return { do: "answer", meetId: idFrom(a.meetId), yes: a.yes === true };
    case "won":
      return { do: "won", meetId: idFrom(a.meetId), winnerId: a.winnerId == null ? null : idFrom(a.winnerId) };
    default:
      return bad();
  }
}

const myPart = ({ in: playing, as, wish, clue, lookingAt, nobody, lights }: MeetPlayer) => ({
  in: playing,
  as,
  wish,
  clue,
  lookingAt,
  nobody,
  lights,
});

/** The room as it is now, and everything that changed for anybody. */
function write(db: Firestore, tx: Transaction, eventId: string, before: MeetRoom, after: MeetRoom) {
  const { changed, gone, players } = handOver(before, after);
  const party = `events/${eventId}`;
  tx.set(roomRef(db, eventId), after);
  for (const m of changed) tx.set(db.doc(`${party}/meets/${m.id}`), m);
  for (const id of gone) tx.delete(db.doc(`${party}/meets/${id}`));
  for (const id of players) tx.set(db.doc(`${party}/players/${id}`), myPart(after.players[id]!));
  const street = streetOf(after);
  if (JSON.stringify(street) !== JSON.stringify(streetOf(before))) tx.set(db.doc(`${party}/live/street`), street);
}

/** Everybody who waits may get somebody now, so the room has to know whom they blocked. */
async function blocksOfWaiting(db: Firestore, tx: Transaction, room: MeetRoom, me: string) {
  const waiting = Object.keys(room.players).filter((id) => id !== me && room.players[id]!.in && room.players[id]!.lookingAt !== null);
  const docs = waiting.length ? await tx.getAll(...waiting.map((id) => hiddenRef(db, id))) : [];
  return new Map(docs.map((d, i) => [waiting[i]!, hiddenIn(d.data())]));
}

const friendsOf = async (db: Firestore, me: string): Promise<string[]> => {
  const rows = await db.collection("friends").where("userIds", "array-contains", me).get();
  return rows.docs.flatMap((d) => (d.data().status === "accepted" ? (d.data().userIds as string[]) : [])).filter((id) => id !== me);
};

export async function meet(
  db: Firestore,
  me: string,
  data: Record<string, unknown>,
  { now = Date.now(), random = Math.random }: { now?: number; random?: () => number } = {},
): Promise<void> {
  const eventId = idFrom(data.eventId);
  const move = moveFrom(data.action);
  const friends = move.do === "find" ? await friendsOf(db, me) : [];
  await db.runTransaction(async (tx) => {
    const [event, member, saved, hidden, account, user] = (
      await tx.getAll(
        db.doc(`events/${eventId}`),
        db.doc(`eventMembers/${eventId}_${me}`),
        roomRef(db, eventId),
        hiddenRef(db, me),
        db.doc(`users/${me}/private/account`),
        db.doc(`users/${me}`),
      )
    ).map((d) => d.data());
    if (!event) throw new Refused("not-found", "no-event");
    // Leaving is always possible.
    if (move.do !== "leave") {
      if (isOver(event, now)) throw new Refused("failed-precondition", "over");
      if (((event.off as string[]) ?? []).includes("meet")) throw new Refused("failed-precondition", "meet-off");
      const here = hostsOf(event).includes(me) || Boolean(member?.checkedInAt);
      if (!here || now < millis(event.startsAt)) throw new Refused("permission-denied", "meet-not-here");
      const problem = ageProblem(ADULT, account);
      if (problem) throw new Refused("failed-precondition", problem === "too-young" ? "meet-adults" : problem);
    }
    const room = (saved as MeetRoom | undefined) ?? emptyRoom();
    const blocked = hiddenIn(hidden);
    const others = await blocksOfWaiting(db, tx, room, me);
    const action: MeetAction =
      move.do === "join"
        ? { ...move, name: String(user?.displayName ?? "").slice(0, 80), avatarUrl: (user?.avatarUrl as string) ?? null }
        : move;
    const newId = () => db.collection("events").doc().id;
    let next: MeetRoom;
    try {
      next = step(room, me, action, { now, random, blocked, friends, newId }, (id) => (id === me ? blocked : (others.get(id) ?? [])));
    } catch (e) {
      if (e instanceof MeetRefused) throw new Refused("failed-precondition", e.reason);
      throw e;
    }
    write(db, tx, eventId, room, next);
  });
}

/** Off the guest list, or no longer on Tipsy (`forget`): nothing with them stays open. */
export async function leaveRoom(db: Firestore, eventId: string, userId: string, { forget = false } = {}): Promise<void> {
  if (!(await roomRef(db, eventId).get()).data()?.players?.[userId]) return;
  await db.runTransaction(async (tx) => {
    const room = (await tx.get(roomRef(db, eventId))).data() as MeetRoom | undefined;
    if (!room?.players[userId]) return;
    const others = await blocksOfWaiting(db, tx, room, userId);
    const ctx = { now: Date.now(), random: Math.random, blocked: [], newId: () => db.collection("events").doc().id };
    const next = step(room, userId, { do: "leave" }, ctx, (id) => others.get(id) ?? []);
    write(db, tx, eventId, room, next);
    if (!forget) return;
    tx.update(roomRef(db, eventId), { [`players.${userId}`]: FieldValue.delete() });
    tx.delete(db.doc(`events/${eventId}/players/${userId}`));
  });
}

/** Whom they met, out of everybody's list. */
export async function forgetMeets(db: Firestore, eventId: string, userId: string): Promise<void> {
  await leaveRoom(db, eventId, userId, { forget: true });
  const rows = await db.collection(`events/${eventId}/meets`).where("userIds", "array-contains", userId).get();
  await Promise.all(rows.docs.map((d) => d.ref.delete()));
}
