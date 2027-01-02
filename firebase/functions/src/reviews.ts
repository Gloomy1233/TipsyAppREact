/**
 * What guests say about a host, in a way nobody can play with.
 *
 * A review waits until nobody can write one anymore. Then all of a party's reviews are
 * counted at once, so the host can't tell who said what. Every guest has one voice for
 * a host, for ever: coming ten times, or to ten parties made for it, changes nothing.
 */
import { Timestamp, type DocumentData, type Firestore } from "firebase-admin/firestore";
import { HOUR, hostsOf, idFrom, isOver, membersOf, millis, Refused, rowsOf } from "./core";

const DAY = 24 * HOUR;
/** How long after the end somebody can say how it was. The app has the same number in src/utils/reviews.ts. */
export const REVIEW_MS = 5 * DAY;
/** Fewer voices than this, and everybody would know whose they are. */
export const VOICES = 5;
/** An account made for the party doesn't count. */
const OLD_ENOUGH = 3 * DAY;

export const AGAIN = ["yes", "maybe", "no"];
export const GOOD = ["safe", "warm", "music", "people", "described"];

const friendsId = (a: string, b: string) => `friends/${[a, b].sort().join("_")}`;
const score = (hostId: string, guestId: string) => `hostVoices/${hostId}_${guestId}`;

export async function reviewParty(db: Firestore, me: string, data: Record<string, unknown>, now = Date.now()): Promise<void> {
  const eventId = idFrom(data.eventId);
  const { again } = data;
  const good = Array.isArray(data.good) ? [...new Set(data.good)] : [];
  if (!AGAIN.includes(again as string) || good.length > 3 || !good.every((g) => GOOD.includes(g as string))) {
    throw new Refused("invalid-argument", "bad-request");
  }
  const [event, member] = (await db.getAll(db.doc(`events/${eventId}`), db.doc(`eventMembers/${eventId}_${me}`))).map((d) => d.data());
  if (!event) throw new Refused("not-found", "no-event");
  if (hostsOf(event).includes(me) || !member?.checkedInAt) throw new Refused("permission-denied", "review-not-there");
  if (event.status === "cancelled" || !isOver(event, now)) throw new Refused("failed-precondition", "review-early");
  if (now > millis(event.endsAt) + REVIEW_MS) throw new Refused("failed-precondition", "review-late");
  const friends = (await db.doc(friendsId(event.hostId, me)).get()).data();
  if (knewBefore(friends, event)) throw new Refused("failed-precondition", "review-friend");
  await db.doc(`reviews/${eventId}_${me}`).set({ eventId, userId: me, hostId: event.hostId, again, good, at: Timestamp.fromMillis(now) });
}

/** Friends say nice things. Those who became friends at the party may. */
const knewBefore = (friends: DocumentData | undefined, event: DocumentData) =>
  friends?.status === "accepted" && millis(friends.acceptedAt) < millis(event.startsAt);

/** The days are over: every review is looked at once more, and then they are gone. */
export async function countReviews(db: Firestore, eventId: string): Promise<void> {
  const event = (await db.doc(`events/${eventId}`).get()).data();
  const { docs } = await db.collection("reviews").where("eventId", "==", eventId).get();
  if (event && event.status !== "cancelled") {
    const hostId = event.hostId as string;
    const counted = (
      await Promise.all(
        docs.map(async (d) => {
          const r = d.data();
          const [member, user, friends] = (
            await db.getAll(db.doc(`eventMembers/${eventId}_${r.userId}`), db.doc(`users/${r.userId}`), db.doc(friendsId(hostId, r.userId)))
          ).map((x) => x.data());
          const ok =
            member?.checkedInAt &&
            !hostsOf(event).includes(r.userId) &&
            user &&
            millis(user.createdAt) <= millis(event.startsAt) - OLD_ENOUGH &&
            !knewBefore(friends, event);
          return ok ? r : null;
        }),
      )
    ).filter((r) => r !== null);
    if (counted.length >= VOICES) {
      await Promise.all(
        counted.map(async (r) => {
          const ref = db.doc(score(hostId, r.userId));
          // A clean-up that runs twice, or an older party counted later, changes nothing.
          const before = (await ref.get()).data();
          if (before && millis(before.at) >= millis(r.at)) return;
          await ref.set({ hostId, guestId: r.userId, again: r.again, good: r.good, at: r.at });
        }),
      );
      await recountHost(db, hostId);
    }
  }
  await Promise.all(docs.map((d) => d.ref.delete()));
}

export async function recountHost(db: Firestore, hostId: string): Promise<void> {
  const user = db.doc(`users/${hostId}`);
  if (!(await user.get()).exists) return;
  const voices = await rowsOf(db.collection("hostVoices").where("hostId", "==", hostId));
  const liked = Object.fromEntries(GOOD.map((g) => [g, voices.filter((v) => (v.good as string[]).includes(g)).length]));
  // Somebody left Tipsy, and too few are left to hide among.
  const hostScore = voices.length < VOICES ? null : { again: voices.filter((v) => v.again === "yes").length, of: voices.length, liked };
  await user.update({ hostScore });
}

/** Gone from Tipsy: what they said, and what was said about them. */
export async function forgetVoices(db: Firestore, userId: string): Promise<void> {
  const voices = db.collection("hostVoices");
  const [said, about, reviews] = await Promise.all([
    voices.where("guestId", "==", userId).get(),
    voices.where("hostId", "==", userId).get(),
    db.collection("reviews").where("userId", "==", userId).get(),
  ]);
  await Promise.all([...said.docs, ...about.docs, ...reviews.docs].map((d) => d.ref.delete()));
  await Promise.all([...new Set(said.docs.map((d) => d.data().hostId as string))].map((hostId) => recountHost(db, hostId)));
}

// -- who shows up -----------------------------------------------------------------------

/** A host looks at somebody who asks: to how many parties did they really come? */
export async function keepRecord(db: Firestore, eventId: string, userId: string, now = Date.now()): Promise<void> {
  const rows = await rowsOf(db.collection("eventMembers").where("userId", "==", userId));
  const last = rows
    .filter((m) => m.role === "guest" && m.eventId !== eventId)
    .sort((a, b) => millis(b.joinedAt) - millis(a.joinedAt))
    .slice(0, 20);
  const was = await Promise.all(
    last.map(async (m) => {
      const e = (await db.doc(`events/${m.eventId}`).get()).data();
      if (!e || e.status === "cancelled" || !isOver(e, now)) return null;
      if (m.checkedInAt) return true;
      // Where nobody checks in, nobody stayed away either.
      const members = await rowsOf(membersOf(db, m.eventId));
      const here = members.filter((x) => x.checkedInAt).length;
      return here >= 3 && here * 2 >= members.length ? false : null;
    }),
  );
  const of = was.filter((w) => w !== null).length;
  const came = was.filter((w) => w === true).length;
  await db.doc(`events/${eventId}/records/${userId}`).set({ came, of });
}
