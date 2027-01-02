/** Codes: made, looked up and used here, because a phone can't be trusted with the counting. */
import { randomInt } from "node:crypto";
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type Firestore,
  type Transaction,
} from "firebase-admin/firestore";
import { ageProblem, blockedBetween, firstName, HOUR, hostsOf, idFrom, isOver, millis, Refused } from "./core";
import { addGuest, mustHost, partyIn } from "./guests";

/** Without 0, O, 1, I and L, which look alike on paper. */
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LENGTH = 6;
const TRIES_AN_HOUR = 10;
const PER_PARTY = 50;
/** For friends of one guest, who may change their mind a few times. */
const PER_GUEST = 20;

const newCode = () => Array.from({ length: LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join("");

/** Case, spaces and the dash don't matter. */
export const cleanCode = (value: unknown) =>
  String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);

const unknown = () => new Refused("not-found", "unknown");

async function freeCode(tx: Transaction, db: Firestore) {
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    if (!(await tx.get(db.doc(`invites/${code}`))).exists) return code;
  }
  throw new Refused("resource-exhausted", "try-again");
}

const nameFrom = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 24) : "") || null;

/** The host's own code, for one person or for up to ten. */
export async function createInvite(
  db: Firestore,
  actorId: string,
  data: { eventId?: unknown; label?: unknown; maxUses?: unknown },
): Promise<{ code: string }> {
  const eventId = idFrom(data.eventId);
  const maxUses = Number(data.maxUses ?? 1);
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 10) {
    throw new Refused("invalid-argument", "bad-request");
  }
  return db.runTransaction(async (tx) => {
    const party = await partyIn(tx, db, eventId);
    mustHost(party, actorId);
    if (isOver(party.event)) throw new Refused("failed-precondition", "over");
    const made = await tx.get(db.collection("invites").where("eventId", "==", eventId).where("kind", "==", "host").count());
    if (made.data().count >= PER_PARTY) throw new Refused("resource-exhausted", "too-many-invites");
    const from = (await tx.get(db.doc(`users/${actorId}`))).data();
    const code = await freeCode(tx, db);
    tx.create(db.doc(`invites/${code}`), {
      eventId,
      kind: "host",
      fromId: actorId,
      fromName: firstName(from?.displayName),
      guestId: null,
      label: nameFrom(data.label),
      maxUses,
      usedBy: [],
      closed: false,
      createdAt: FieldValue.serverTimestamp(),
    });
    return { code };
  });
}

// -- looking up -----------------------------------------------------------------------

/** Ten wrong codes an hour. Kept where only functions can read it. */
async function mayTry(db: Firestore, userId: string) {
  const tries: Timestamp[] = (await db.doc(`limits/${userId}`).get()).data()?.wrongCodes ?? [];
  const recent = tries.filter((t) => millis(t) > Date.now() - HOUR);
  if (recent.length >= TRIES_AN_HOUR) throw new Refused("resource-exhausted", "too-many-tries");
}

const wrongTry = (db: Firestore, userId: string) =>
  db.runTransaction(async (tx) => {
    const ref = db.doc(`limits/${userId}`);
    const tries: Timestamp[] = (await tx.get(ref)).data()?.wrongCodes ?? [];
    const recent = tries.filter((t) => millis(t) > Date.now() - HOUR);
    tx.set(ref, { wrongCodes: [...recent, Timestamp.now()].slice(-TRIES_AN_HOUR) }, { merge: true });
  });

/** A code that isn't there, and one whose host blocked them, count and look the same. */
async function counted<T>(db: Firestore, userId: string, work: () => Promise<T>): Promise<T> {
  await mayTry(db, userId);
  try {
    return await work();
  } catch (e) {
    if (e instanceof Refused && e.reason === "unknown") await wrongTry(db, userId);
    throw e;
  }
}

function mustWork(invite: DocumentData, event: DocumentData, userId: string) {
  if (isOver(event)) throw new Refused("failed-precondition", "over");
  if (invite.closed) throw new Refused("failed-precondition", "closed");
  const again = invite.kind === "host" && invite.usedBy.includes(userId);
  if (!again && invite.usedBy.length >= invite.maxUses) throw new Refused("failed-precondition", "used");
}

export function lookUpInvite(db: Firestore, userId: string, typed: unknown) {
  return counted(db, userId, async () => {
    const code = cleanCode(typed);
    const invite = code.length === LENGTH && (await db.doc(`invites/${code}`).get()).data();
    if (!invite) throw unknown();
    const [event, member, request, account] = await db.getAll(
      db.doc(`events/${invite.eventId}`),
      db.doc(`eventMembers/${invite.eventId}_${userId}`),
      db.doc(`eventRequests/${invite.eventId}_${userId}`),
      db.doc(`users/${userId}/private/account`),
    );
    const e = event.data();
    if (!e || request.data()?.status === "blocked" || (await blockedBetween(db, userId, e.hostId))) {
      throw unknown();
    }
    const isIn = member.exists || hostsOf(e).includes(userId);
    if (!isIn) mustWork(invite, e, userId);
    const full = invite.kind === "host" && e.counts.approved >= e.capacity;
    return {
      code,
      eventId: event.id,
      title: e.title as string,
      startsAt: millis(e.startsAt),
      timezone: (e.timezone ?? null) as string | null,
      area: (e.location?.approx?.areaLabel ?? "") as string,
      hostName: firstName(e.host?.displayName),
      coverUrl: (e.coverUrl ?? null) as string | null,
      minAge: (e.minAge ?? null) as number | null,
      kind: invite.kind as "host" | "plusOne",
      fromName: invite.fromName as string,
      problem: isIn ? "already-in" : (ageProblem(e.minAge, account.data()) ?? (full ? "full" : null)),
    };
  });
}

// -- using ---------------------------------------------------------------------------------

/**
 * On the guest list, or, when the party is full, a request like any other.
 * A friend's friend takes the place that was already counted for them.
 */
export function takeKey(db: Firestore, userId: string, typed: unknown) {
  return counted(db, userId, () =>
    db.runTransaction(async (tx) => {
      const code = cleanCode(typed);
      if (code.length !== LENGTH) throw unknown();
      const inviteRef = db.doc(`invites/${code}`);
      const invite = (await tx.get(inviteRef)).data();
      if (!invite) throw unknown();
      const { eventId, fromId } = invite;
      const party = await partyIn(tx, db, eventId);
      const { event } = party;
      const requestRef = db.doc(`eventRequests/${eventId}_${userId}`);
      const [member, request, account, profile, blocked, blocks, friend] = await tx.getAll(
        db.doc(`eventMembers/${eventId}_${userId}`),
        requestRef,
        db.doc(`users/${userId}/private/account`),
        db.doc(`users/${userId}`),
        db.doc(`blocks/${event.hostId}_${userId}`),
        db.doc(`blocks/${userId}_${event.hostId}`),
        db.doc(`eventRequests/${eventId}_${fromId}`),
      );
      const user = profile.data();
      if (!user || blocked.exists || blocks.exists || request.data()?.status === "blocked") throw unknown();
      if (member.exists || hostsOf(event).includes(userId)) {
        throw new Refused("failed-precondition", "already-in");
      }
      mustWork(invite, event, userId);
      const age = ageProblem(event.minAge, account.data());
      if (age) throw new Refused("failed-precondition", age);

      const face = { displayName: user.displayName, handle: user.handle, avatarUrl: user.avatarUrl ?? null };
      const row = {
        eventId,
        userId,
        user: { ...face, age: user.age ?? null, attended: user.stats?.attended ?? 0 },
        hostId: event.hostId,
        message: null,
        plusOnes: 0,
        createdAt: FieldValue.serverTimestamp(),
        inviteCode: code,
        invitedBy: { userId: fromId, displayName: invite.fromName },
      };
      if (invite.kind === "plusOne") {
        const f = friend.data();
        const mine = f?.guests?.find((g: DocumentData) => g.id === invite.guestId);
        // A code from an earlier time on the list, or a "no" from the host, isn't undone by a friend.
        if (f?.status !== "approved" || mine?.status !== "keySent" || mine.code !== code || request.data()?.status === "rejected") {
          throw new Refused("failed-precondition", "closed");
        }
        const guests = f.guests.map((g: DocumentData) => (g === mine ? { ...g, status: "keyUsed" } : g));
        tx.update(friend.ref, { guests, plusOnes: FieldValue.increment(-1) });
        tx.update(db.doc(`eventMembers/${eventId}_${fromId}`), { plusOnes: FieldValue.increment(-1) });
      } else if (event.counts.approved >= event.capacity) {
        tx.set(requestRef, { ...row, status: "pending", answeredAt: null });
        return { eventId, status: "pending" as const };
      }
      addGuest(tx, db, party, {
        userId,
        user: face,
        plusOnes: 0,
        places: invite.kind === "plusOne" ? 0 : 1,
      });
      tx.set(requestRef, {
        ...row,
        status: "approved",
        byKey: true,
        answeredAt: FieldValue.serverTimestamp(),
      });
      tx.update(inviteRef, { usedBy: FieldValue.arrayUnion(userId) });
      return { eventId, status: "approved" as const };
    }),
  );
}

/** What a guest says about one of the friends they bring. */
export async function setPlusOne(
  db: Firestore,
  userId: string,
  data: { eventId?: unknown; guestId?: unknown; status?: unknown },
): Promise<{ code: string | null }> {
  const eventId = idFrom(data.eventId);
  const { status } = data;
  if (status !== "with" && status !== "keySent" && status !== "cant") {
    throw new Refused("invalid-argument", "bad-request");
  }
  return db.runTransaction(async (tx) => {
    const requestRef = db.doc(`eventRequests/${eventId}_${userId}`);
    const request = (await tx.get(requestRef)).data();
    const party = await partyIn(tx, db, eventId);
    if (request?.status !== "approved") throw new Refused("failed-precondition", "not-in");
    if (isOver(party.event)) throw new Refused("failed-precondition", "over");
    const guest = (request.guests ?? []).find((g: DocumentData) => g.id === data.guestId);
    if (!guest) throw new Refused("not-found", "no-guest");
    if (guest.status === status) return { code: guest.code ?? null };
    if (guest.status === "keyUsed" || guest.status === "cant") {
      throw new Refused("failed-precondition", "used");
    }
    if (status === "keySent") {
      const sent = await tx.get(
        db.collection("invites").where("eventId", "==", eventId).where("kind", "==", "plusOne").where("fromId", "==", userId).count(),
      );
      if (sent.data().count >= PER_GUEST) throw new Refused("resource-exhausted", "too-many-invites");
    }
    const code = status === "keySent" ? await freeCode(tx, db) : null;
    const { code: old, ...rest } = guest;
    const next = { ...rest, status, ...(code ? { code } : {}) };
    const change: DocumentData = {
      guests: request.guests.map((g: DocumentData) => (g === guest ? next : g)),
    };
    if (code) {
      tx.create(db.doc(`invites/${code}`), {
        eventId,
        kind: "plusOne",
        fromId: userId,
        fromName: firstName(request.user?.displayName),
        guestId: guest.id,
        label: guest.name,
        maxUses: 1,
        usedBy: [],
        closed: false,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
    if (old) tx.update(db.doc(`invites/${old}`), { closed: true });
    if (status === "cant") {
      change.plusOnes = FieldValue.increment(-1);
      tx.update(db.doc(`eventMembers/${eventId}_${userId}`), { plusOnes: FieldValue.increment(-1) });
      tx.update(party.ref, { "counts.approved": FieldValue.increment(-1) });
    }
    tx.update(requestRef, change);
    return { code };
  });
}
