/**
 * How long things are kept. A party that ends or is called off leaves one note per
 * kind in `cleanups`, and the job that runs every 5 minutes works through them.
 * Deleting twice does no harm, so a run that stops halfway simply goes on.
 */
import { FieldValue, Timestamp, type DocumentData, type Firestore } from "firebase-admin/firestore";
import { HOUR, millis } from "./core";
import { countReviews, REVIEW_MS } from "./reviews";

const DAY = 24 * HOUR;

/** Hours after the end. The same numbers are in docs/renewal/DATA.md. */
export const KEPT = {
  door: 12 * HOUR,
  votes: DAY,
  neighbour: 2 * DAY,
  /** Reviews are counted, all at once. */
  score: REVIEW_MS,
  jobs: 7 * DAY,
  names: 30 * DAY,
};
type Kind = keyof typeof KEPT;

export async function planCleanups(db: Firestore, eventId: string, event: DocumentData, now = Date.now()) {
  const from = event.status === "cancelled" ? now : Math.min(millis(event.endsAt), now);
  const batch = db.batch();
  for (const kind of Object.keys(KEPT) as Kind[]) {
    batch.set(db.doc(`cleanups/${eventId}_${kind}`), {
      eventId,
      kind,
      dueAt: Timestamp.fromMillis(from + KEPT[kind]),
    });
  }
  await batch.commit();
}

const WORK: Record<Kind, (db: Firestore, eventId: string) => Promise<unknown>> = {
  async door(db, eventId) {
    const ref = db.doc(`events/${eventId}`);
    await Promise.all([
      db.recursiveDelete(ref.collection("rings")),
      db.recursiveDelete(ref.collection("doorAlerts")),
      ref.collection("private").doc("door").delete(),
      deleteAll(db, "pings", eventId),
      db.doc(`pings/${eventId}`).delete(),
    ]);
  },
  async votes(db, eventId) {
    const ref = db.doc(`events/${eventId}`);
    await Promise.all([
      db.recursiveDelete(ref.collection("live")),
      // Who was looking for whom. Whom you met stays a week, in `meets`.
      db.recursiveDelete(ref.collection("players")),
      ref.collection("private").doc("meet").delete(),
    ]);
  },
  async neighbour(db, eventId) {
    const ref = db.doc(`events/${eventId}/private/neighbour`);
    const token = (await ref.get()).data()?.token;
    if (token) await db.recursiveDelete(db.doc(`neighbourNotes/${token}`));
    await ref.delete();
  },
  score: countReviews,
  async jobs(db, eventId) {
    await db.recursiveDelete(db.collection(`events/${eventId}/meets`));
    const rows = await Promise.all(
      ["eventRequests", "eventMembers"].map((name) => db.collection(name).where("eventId", "==", eventId).get()),
    );
    const writer = db.bulkWriter();
    for (const d of rows.flatMap((r) => r.docs)) {
      if (!d.data().job) continue;
      const isRequest = d.ref.parent.id === "eventRequests";
      void writer.update(d.ref, isRequest ? { job: null, jobGiven: false } : { job: FieldValue.delete() });
    }
    await writer.close();
    const ref = db.doc(`events/${eventId}`);
    if ((await ref.get()).exists) await ref.update({ jobs: {}, jobsTaken: [] });
  },
  async names(db, eventId) {
    const ref = db.doc(`events/${eventId}`);
    const requests = await db.collection("eventRequests").where("eventId", "==", eventId).get();
    const writer = db.bulkWriter();
    for (const d of requests.docs) {
      if (d.data().guests?.length || d.data().knock) void writer.update(d.ref, { guests: [], knock: null });
    }
    await writer.close();
    await Promise.all([
      db.recursiveDelete(ref.collection("keys")),
      db.recursiveDelete(ref.collection("records")),
      db.recursiveDelete(ref.collection("notes")),
      ref.collection("private").doc("entry").delete(),
      ref.collection("private").doc("newcomers").delete(),
      deleteAll(db, "invites", eventId),
      deleteAll(db, "farewells", eventId),
    ]);
  },
};

async function deleteAll(db: Firestore, name: string, eventId: string) {
  const rows = await db.collection(name).where("eventId", "==", eventId).get();
  const writer = db.bulkWriter();
  for (const d of rows.docs) void writer.delete(d.ref);
  await writer.close();
}

export async function cleanUp(db: Firestore, now = Date.now()): Promise<number> {
  const due = await db.collection("cleanups").where("dueAt", "<=", Timestamp.fromMillis(now)).limit(50).get();
  for (const d of due.docs) {
    const { eventId, kind } = d.data() as { eventId: string; kind: Kind };
    await WORK[kind](db, eventId);
    await d.ref.delete();
  }
  return due.size;
}
