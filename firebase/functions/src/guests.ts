/** Who is on the guest list. Every change moves the places, the chat and the key together. */
import {
  FieldValue,
  type DocumentData,
  type DocumentReference,
  type Firestore,
  type Transaction,
} from "firebase-admin/firestore";
import { ageProblem, isOver, idFrom, jobTimes, Refused, hostsOf } from "./core";

interface Party {
  id: string;
  ref: DocumentReference;
  event: DocumentData;
  hasChat: boolean;
  /** The party game being played, if there is one. */
  game?: DocumentData;
}

/** Reads first: in a transaction nothing may be read after the first write. */
export async function partyIn(tx: Transaction, db: Firestore, eventId: string): Promise<Party> {
  const ref = db.doc(`events/${eventId}`);
  const [event, chat, game] = await tx.getAll(ref, db.doc(`chats/event_${eventId}`), ref.collection("live").doc("game"));
  const data = event.data();
  if (!data) throw new Refused("not-found", "no-event");
  return { id: eventId, ref, event: data, hasChat: chat.exists, game: game.data() };
}

export function mustHost({ event }: Party, actorId: string) {
  if (!hostsOf(event).includes(actorId)) throw new Refused("permission-denied", "not-host");
}

const memberRef = (db: Firestore, eventId: string, userId: string) =>
  db.doc(`eventMembers/${eventId}_${userId}`);

interface Joining {
  userId: string;
  user: DocumentData;
  plusOnes: number;
  /** Places it takes. 0 for a friend's friend, whose place was already counted. */
  places: number;
  job?: string | null;
}

/** This row is what unlocks the address, the wall and live mode. */
export function addGuest(tx: Transaction, db: Firestore, party: Party, joining: Joining) {
  const { displayName, handle, avatarUrl } = joining.user;
  const job = joining.job ? jobTimes(party.event, joining.job) : null;
  tx.set(memberRef(db, party.id, joining.userId), {
    eventId: party.id,
    userId: joining.userId,
    role: "guest",
    user: { displayName, handle, avatarUrl },
    plusOnes: joining.plusOnes,
    checkedInAt: null,
    joinedAt: FieldValue.serverTimestamp(),
    ...(job ? { job } : {}),
  });
  // An answer from an earlier time on the list doesn't open the address now.
  tx.delete(party.ref.collection("keys").doc(joining.userId));
  const change: DocumentData = {};
  if (joining.places) change["counts.approved"] = FieldValue.increment(joining.places);
  if (job) change.jobsTaken = FieldValue.arrayUnion(job.kind);
  if (Object.keys(change).length > 0) tx.update(party.ref, change);
  if (party.hasChat) {
    tx.update(db.doc(`chats/event_${party.id}`), {
      participantIds: FieldValue.arrayUnion(joining.userId),
      [`participants.${joining.userId}`]: { displayName, avatarUrl },
    });
  }
}

/** Without this a dealer who is off the list keeps the cards, and the others can't go on. */
function getUp(tx: Transaction, { ref, game }: Party, userId: string) {
  if (!game?.players?.includes(userId)) return;
  const table = ref.collection("live").doc("game");
  tx.delete(table.collection("answers").doc(userId));
  const players = game.players.filter((id: string) => id !== userId);
  if (players.length === 0) {
    tx.delete(table);
    return;
  }
  tx.update(table, {
    players,
    ...(game.dealerId === userId ? { dealerId: players[0] } : {}),
    ...(game.turnId === userId ? { turnId: null, choice: null } : {}),
  });
}

/** Takes away everything `addGuest` gave, and the ring. `cant` keeps the guest's own answer. */
export function removeGuest(
  tx: Transaction,
  db: Firestore,
  party: Party,
  request: DocumentData,
  { cant = false } = {},
) {
  const { userId } = request;
  tx.delete(memberRef(db, party.id, userId));
  tx.update(party.ref, {
    "counts.approved": FieldValue.increment(-(1 + Number(request.plusOnes ?? 0))),
    ...(request.jobGiven ? { jobsTaken: FieldValue.arrayRemove(request.job) } : {}),
  });
  const key = party.ref.collection("keys").doc(userId);
  if (cant) {
    tx.set(
      key,
      { answer: "cant", plusOnes: 0, answeredAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
  } else {
    tx.delete(key);
  }
  tx.delete(party.ref.collection("rings").doc(userId));
  getUp(tx, party, userId);
  // Otherwise the door would still buzz for them, and open to them if they come back.
  tx.set(party.ref.collection("private").doc("door"), { people: FieldValue.arrayRemove(userId) }, { merge: true });
  if (party.hasChat) {
    tx.update(db.doc(`chats/event_${party.id}`), {
      participantIds: FieldValue.arrayRemove(userId),
      [`participants.${userId}`]: FieldValue.delete(),
      [`unread.${userId}`]: FieldValue.delete(),
      [`typing.${userId}`]: FieldValue.delete(),
    });
  }
}

const NO_JOB = { job: null, jobGiven: false };
/** A job given back a moment ago is still marked as given: `dropJob` needs that to free it. */
const noJob = (request: DocumentData) => (request.job ? NO_JOB : {});

export type Decision = "approved" | "rejected" | "blocked" | "released";

/**
 * The host's answer to a request, removing a guest ("blocked" after "approved")
 * or taking a silent guest's place back ("released": they may ask again).
 * Reads and writes together, so two hosts, or two taps, can't let in more
 * people than fit, or give one job twice.
 */
export async function decide(
  db: Firestore,
  actorId: string,
  requestId: string,
  decision: Decision,
  { withJob = false } = {},
): Promise<void> {
  if (!["approved", "rejected", "blocked", "released"].includes(decision)) {
    throw new Refused("invalid-argument", "bad-request");
  }
  await db.runTransaction(async (tx) => {
    const requestRef = db.doc(`eventRequests/${idFrom(requestId)}`);
    const request = (await tx.get(requestRef)).data();
    if (!request) throw new Refused("not-found", "no-request");
    const party = await partyIn(tx, db, request.eventId);
    const { event } = party;
    mustHost(party, actorId);
    const [account, ...blocks] = await tx.getAll(
      db.doc(`users/${request.userId}/private/account`),
      db.doc(`blocks/${event.hostId}_${request.userId}`),
      db.doc(`blocks/${request.userId}_${event.hostId}`),
    );

    if (request.status === decision) return;
    if (decision === "released" && request.status === "cancelled" && request.takenBack) return;
    // A guest can still be taken off the list, and someone the host passed on can still be let in.
    const changesMind =
      (["blocked", "released"].includes(decision) && request.status === "approved") ||
      (decision === "approved" && request.status === "rejected" && !request.silent);
    if (!changesMind && (request.status !== "pending" || decision === "released")) {
      throw new Refused("failed-precondition", "already-answered");
    }
    if (isOver(event)) throw new Refused("failed-precondition", "over");
    // They blocked each other after the "no". Who did it isn't said.
    if (decision === "approved" && blocks.some((b) => b.exists)) throw new Refused("not-found", "no-request");

    const change: DocumentData = {
      status: decision === "released" ? "cancelled" : decision,
      answeredAt: FieldValue.serverTimestamp(),
    };
    if (decision === "approved") {
      const people = 1 + Number(request.plusOnes ?? 0);
      const left = event.capacity - event.counts.approved;
      if (people > left) throw new Refused("failed-precondition", "full", Math.max(0, left));
      // The limit may be newer than the request.
      const age = ageProblem(event.minAge, account.data());
      if (age) throw new Refused("failed-precondition", age);
      if (withJob) mustBeFree(event, request);
      addGuest(tx, db, party, {
        userId: request.userId,
        user: request.user,
        plusOnes: people - 1,
        places: people,
        job: withJob ? request.job : null,
      });
      if (withJob) change.jobGiven = true;
    } else if (request.status === "approved") {
      removeGuest(tx, db, party, request);
      Object.assign(change, noJob(request));
      if (decision === "released") change.takenBack = true;
    }
    tx.update(requestRef, change);
  });
}

/** The host blocked this guest everywhere: off the list without a word. What is over stays as it was. */
export async function removeBlocked(db: Firestore, requestId: string): Promise<void> {
  await db.runTransaction(async (tx) => {
    const requestRef = db.doc(`eventRequests/${requestId}`);
    const request = (await tx.get(requestRef)).data();
    if (request?.status !== "approved") return;
    if (!(await tx.get(db.doc(`events/${request.eventId}`))).exists) return;
    const party = await partyIn(tx, db, request.eventId);
    if (isOver(party.event)) return;
    removeGuest(tx, db, party, request);
    tx.update(requestRef, {
      ...noJob(request),
      status: "blocked",
      silent: true,
      answeredAt: FieldValue.serverTimestamp(),
    });
  });
}

/** "I can't make it": the place is free again, and they may ask again. */
export async function leaveParty(db: Firestore, userId: string, eventId: string): Promise<void> {
  await db.runTransaction(async (tx) => {
    const requestRef = db.doc(`eventRequests/${idFrom(eventId)}_${userId}`);
    const request = (await tx.get(requestRef)).data();
    const party = await partyIn(tx, db, eventId);
    if (request?.status === "cancelled") return;
    if (request?.status !== "approved") throw new Refused("failed-precondition", "not-in");
    if (isOver(party.event)) throw new Refused("failed-precondition", "over");
    removeGuest(tx, db, party, request, { cant: true });
    tx.update(requestRef, {
      ...noJob(request),
      status: "cancelled",
      left: true,
      answeredAt: FieldValue.serverTimestamp(),
    });
  });
}

// -- jobs ------------------------------------------------------------------------------

/** Only what the guest asked for, and only while nobody has it. */
function mustBeFree(event: DocumentData, request: DocumentData) {
  if (!request.job) throw new Refused("failed-precondition", "no-job");
  const free = jobTimes(event, request.job) && !(event.jobsTaken ?? []).includes(request.job);
  if (!free) throw new Refused("failed-precondition", "job-taken");
}

/** The host gives a guest the job they offered to do, or takes it back. */
export async function giveJob(
  db: Firestore,
  actorId: string,
  requestId: string,
  give: boolean,
): Promise<void> {
  await db.runTransaction(async (tx) => {
    const requestRef = db.doc(`eventRequests/${idFrom(requestId)}`);
    const request = (await tx.get(requestRef)).data();
    if (!request) throw new Refused("not-found", "no-request");
    const party = await partyIn(tx, db, request.eventId);
    mustHost(party, actorId);
    if (request.status !== "approved") throw new Refused("failed-precondition", "not-in");
    if (isOver(party.event)) throw new Refused("failed-precondition", "over");
    if (Boolean(request.jobGiven) === give) return;
    if (give) mustBeFree(party.event, request);
    tx.update(memberRef(db, party.id, request.userId), {
      job: give ? jobTimes(party.event, request.job) : FieldValue.delete(),
    });
    tx.update(party.ref, {
      jobsTaken: give ? FieldValue.arrayUnion(request.job) : FieldValue.arrayRemove(request.job),
    });
    tx.update(requestRef, give ? { jobGiven: true } : NO_JOB);
  });
}

/** "I can't do it" is written by the guest's phone, which only clears `job`. The rest is here. */
export async function dropJob(db: Firestore, requestId: string, kind: string): Promise<boolean> {
  return db.runTransaction(async (tx) => {
    const requestRef = db.doc(`eventRequests/${requestId}`);
    const request = (await tx.get(requestRef)).data();
    // Delivered twice, or given again since.
    if (!request?.jobGiven || request.job) return false;
    const eventRef = db.doc(`events/${request.eventId}`);
    const [event, member] = await tx.getAll(eventRef, memberRef(db, request.eventId, request.userId));
    if (event.exists) tx.update(eventRef, { jobsTaken: FieldValue.arrayRemove(kind) });
    if (member.exists) tx.update(member.ref, { job: FieldValue.delete() });
    tx.update(requestRef, { jobGiven: false });
    return Boolean(event.exists && !isOver(event.data()!));
  });
}

/** The party moved, or the host changed the jobs: whoever has one keeps it at its new time. */
export async function syncJobs(db: Firestore, eventId: string): Promise<void> {
  const given = db
    .collection("eventRequests")
    .where("eventId", "==", eventId)
    .where("jobGiven", "==", true);
  await db.runTransaction(async (tx) => {
    const eventRef = db.doc(`events/${eventId}`);
    const event = (await tx.get(eventRef)).data();
    if (!event) return;
    const rows = (await tx.get(given)).docs;
    const kept: string[] = [];
    for (const row of rows) {
      const { userId, job } = row.data();
      const times = job ? jobTimes(event, job) : null;
      if (times) kept.push(job);
      else tx.update(row.ref, NO_JOB);
      tx.update(memberRef(db, eventId, userId), { job: times ?? FieldValue.delete() });
    }
    if (JSON.stringify([...(event.jobsTaken ?? [])].sort()) !== JSON.stringify(kept.sort())) {
      tx.update(eventRef, { jobsTaken: kept });
    }
  });
}
