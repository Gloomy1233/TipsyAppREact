/** Blocking, limits against spam, and leaving Tipsy for good. */
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type Firestore,
  type Query,
} from "firebase-admin/firestore";
import { HOUR, isOver } from "./core";
import { leaveParty, removeBlocked } from "./guests";
import { forgetMeets } from "./meet";
import { forgetVoices } from "./reviews";

// -- limits --------------------------------------------------------------------------

const PER_HOUR = { requests: 20, friends: 20 };
const REPORTS_A_DAY = 20;
/** Parties one person can publish in a day. Nobody hosts ten, but a script hosts thousands. */
const PARTIES_A_DAY = 10;

/** Counts what someone did lately, this one included. */
const tooMany = async (rows: Query, since: number, most: number) => {
  const lately = rows.where("createdAt", ">", Timestamp.fromMillis(Date.now() - since)).orderBy("createdAt", "desc");
  return (await lately.count().get()).data().count > most;
};

export const tooManyRequests = (db: Firestore, userId: string) =>
  tooMany(db.collection("eventRequests").where("userId", "==", userId), HOUR, PER_HOUR.requests);

export const tooManyFriendRequests = (db: Firestore, userId: string) =>
  tooMany(db.collection("friends").where("requestedBy", "==", userId), HOUR, PER_HOUR.friends);

/** Too many parties in a day: this one never appears. True if it is gone. */
export async function partyCreated(db: Firestore, eventId: string, event: DocumentData): Promise<boolean> {
  if (!(await tooMany(db.collection("events").where("hostId", "==", event.hostId), 24 * HOUR, PARTIES_A_DAY))) return false;
  await Promise.all([
    db.recursiveDelete(db.doc(`events/${eventId}`)),
    db.doc(`eventMembers/${eventId}_${event.hostId}`).delete(),
    db.doc(`chats/event_${eventId}`).delete(),
  ]);
  return true;
}

/** One person can't bury the reports of others. */
export async function reportCreated(db: Firestore, reportId: string, report: DocumentData): Promise<void> {
  const mine = db.collection("reports").where("reporterId", "==", report.reporterId);
  if (await tooMany(mine, 24 * HOUR, REPORTS_A_DAY)) await db.doc(`reports/${reportId}`).delete();
}

// -- blocking ------------------------------------------------------------------------------

/** Everyone a person shouldn't meet in lists: blocked by them, or who blocked them. */
export async function refreshHidden(db: Firestore, userId: string): Promise<void> {
  const blocks = db.collection("blocks");
  await db.runTransaction(async (tx) => {
    if (!(await tx.get(db.doc(`users/${userId}`))).exists) return;
    const [mine, theirs] = await Promise.all([
      tx.get(blocks.where("byId", "==", userId)),
      tx.get(blocks.where("userId", "==", userId)),
    ]);
    const ids = [...mine.docs.map((d) => d.data().userId), ...theirs.docs.map((d) => d.data().byId)];
    tx.set(db.doc(`users/${userId}/private/hidden`), { ids: [...new Set<string>(ids)].sort() });
  });
}

/** Ends what the two had. Nobody is told. */
export async function blockChanged(
  db: Firestore,
  before: DocumentData | undefined,
  after: DocumentData | undefined,
): Promise<void> {
  const block = after ?? before;
  if (!block) return;
  const { byId, userId } = block as { byId: string; userId: string };
  await Promise.all([refreshHidden(db, byId), refreshHidden(db, userId)]);
  if (!after) return;

  const requests = db.collection("eventRequests");
  const news = db.collection("notifications").where("userId", "==", byId);
  const [asked, wasAsked, ...old] = await Promise.all([
    requests.where("userId", "==", byId).where("hostId", "==", userId).where("status", "==", "pending").get(),
    requests.where("userId", "==", userId).where("hostId", "==", byId).where("status", "==", "pending").get(),
    news.where("data.userId", "==", userId).get(),
    news.where("data.byId", "==", userId).get(),
  ]);
  const batch = db.batch();
  const close = (status: string) => ({ status, silent: true, answeredAt: FieldValue.serverTimestamp() });
  asked.docs.forEach((d) => batch.update(d.ref, close("cancelled")));
  wasAsked.docs.forEach((d) => batch.update(d.ref, close("rejected")));
  old.flatMap((o) => o.docs).forEach((d) => batch.delete(d.ref));
  const [low, high] = [byId, userId].sort();
  batch.delete(db.doc(`friends/${low}_${high}`));
  await batch.commit();
  // The street with it. At a party of the other one, whoever blocks can leave by themselves.
  const guest = await requests.where("userId", "==", userId).where("hostId", "==", byId).where("status", "==", "approved").get();
  for (const d of guest.docs) await removeBlocked(db, d.id);
}

// -- leaving for good --------------------------------------------------------------------------

/** What isn't Firestore. Injected, so tests don't need Storage or Auth. */
export interface Outside {
  deleteFolder: (prefix: string) => Promise<void>;
  deleteFiles: (paths: string[]) => Promise<void>;
  deleteLogin: (userId: string) => Promise<void>;
}

const NOBODY = { displayName: "Someone who left", handle: "", avatarUrl: null, isVerified: false, rating: 0 };

/**
 * Removes a person. Every step may run again, and the login goes last: if it stops
 * halfway, they can sign in and press the button once more.
 *
 * What stays: a party that others were at (without the host's name, address and
 * plan), votes in polls (an id nobody can look up) and reports about them.
 */
export async function deleteAccount(db: Firestore, outside: Outside, userId: string): Promise<void> {
  const each = async (query: Query, work: (d: FirebaseFirestore.QueryDocumentSnapshot) => Promise<unknown>) => {
    const { docs } = await query.get();
    for (let i = 0; i < docs.length; i += 20) await Promise.all(docs.slice(i, i + 20).map(work));
  };
  const events = db.collection("events");

  // Their parties: called off if still to come, so that guests hear of it.
  await each(events.where("hostId", "==", userId), async (d) => {
    const e = d.data();
    await d.ref.update({
      host: NOBODY,
      coverUrl: null,
      coverVideoUrl: null,
      ...(isOver(e) ? {} : { status: "cancelled" }),
    });
    await Promise.all(
      ["location", "details", "entry", "door", "neighbour"].map(async (name) => {
        const ref = d.ref.collection("private").doc(name);
        const token = name === "neighbour" ? (await ref.get()).data()?.token : null;
        if (token) await db.recursiveDelete(db.doc(`neighbourNotes/${token}`));
        await ref.delete();
      }),
    );
  });
  await each(events.where("coHostIds", "array-contains", userId), (d) =>
    d.ref.update({ coHostIds: FieldValue.arrayRemove(userId) }),
  );

  // Parties of others: the place is free again.
  await each(db.collection("eventRequests").where("userId", "==", userId), async (d) => {
    const { eventId, status } = d.data();
    const event = db.doc(`events/${eventId}`);
    const e = (await event.get()).data();
    if (status === "approved" && e && !isOver(e)) await leaveParty(db, userId, eventId);
    await Promise.all([
      event.collection("keys").doc(userId).delete(),
      event.collection("rings").doc(userId).delete(),
      event.collection("doorAlerts").doc(userId).delete(),
      event.collection("notes").doc(userId).delete(),
      event.collection("live").doc("ending").collection("votes").doc(userId).delete(),
      event.collection("live").doc("game").collection("answers").doc(userId).delete(),
      forgetMeets(db, eventId, userId),
      event.collection("records").doc(userId).delete(),
    ]);
    await d.ref.delete();
  });
  await each(db.collection("eventMembers").where("userId", "==", userId), (d) => d.ref.delete());

  // What they made. Triggers remove the files and count again.
  await each(db.collection("media").where("ownerId", "==", userId), (d) => d.ref.delete());
  await each(db.collection("stories").where("ownerId", "==", userId), (d) => d.ref.delete());
  await each(db.collectionGroup("comments").where("userId", "==", userId), (d) => d.ref.delete());
  await each(db.collection("media").where("likedBy", "array-contains", userId), (d) =>
    d.ref.update({
      likedBy: FieldValue.arrayRemove(userId),
      likeCount: Math.max(0, (d.data().likedBy as string[]).length - 1),
    }),
  );
  await each(db.collection("stories").where("viewedBy", "array-contains", userId), (d) =>
    d.ref.update({ viewedBy: FieldValue.arrayRemove(userId) }),
  );

  // Chats: one with a single other person goes, in a party's chat only their words do.
  await each(db.collection("chats").where("participantIds", "array-contains", userId), async (d) => {
    if (d.data().type === "dm") {
      await outside.deleteFolder(`chatMedia/${d.id}/`);
      await db.recursiveDelete(d.ref);
      return;
    }
    await d.ref.update({
      participantIds: FieldValue.arrayRemove(userId),
      [`participants.${userId}`]: FieldValue.delete(),
      [`unread.${userId}`]: FieldValue.delete(),
      [`readAt.${userId}`]: FieldValue.delete(),
      [`typing.${userId}`]: FieldValue.delete(),
      mutedBy: FieldValue.arrayRemove(userId),
    });
  });
  await each(db.collectionGroup("messages").where("senderId", "==", userId), async (d) => {
    const chat = d.ref.parent.parent;
    if (!chat) return;
    if (d.data().mediaUrl) {
      await outside.deleteFiles(["jpg", "mp4"].map((ext) => `chatMedia/${chat.id}/${d.id}.${ext}`));
    }
    const last = (await chat.get()).data()?.lastMessage;
    if (last?.id === d.id) await chat.update({ lastMessage: null });
    await d.ref.delete();
  });

  const mine: [string, string][] = [
    ["friends", "requestedBy"],
    ["notifications", "userId"],
    ["notifications", "data.userId"],
    ["notifications", "data.byId"],
    ["farewells", "userId"],
    ["blocks", "byId"],
    ["blocks", "userId"],
    ["invites", "fromId"],
  ];
  for (const [name, field] of mine) {
    await each(db.collection(name).where(field, "==", userId), (d) => d.ref.delete());
  }
  await each(db.collection("friends").where("userIds", "array-contains", userId), (d) => d.ref.delete());

  for (const folder of ["users", "eventCovers", "stories"]) {
    await outside.deleteFolder(`${folder}/${userId}/`);
  }
  await forgetVoices(db, userId);
  await db.doc(`limits/${userId}`).delete();
  await each(db.collection("handles").where("userId", "==", userId), (d) => d.ref.delete());
  // With everything in `users/{id}/private`.
  await db.recursiveDelete(db.doc(`users/${userId}`));
  await outside.deleteLogin(userId);
}
