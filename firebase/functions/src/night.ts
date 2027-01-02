/** What happens on the night itself, and the morning after. */
import {
  AggregateField,
  FieldValue,
  Timestamp,
  type DocumentData,
  type Firestore,
} from "firebase-admin/firestore";
import {
  dayAndArea,
  firstName,
  HOUR,
  hostsOf,
  isOver,
  membersOf,
  millis,
  notify,
  pingOnce,
  type Push,
} from "./core";

// -- still coming? -------------------------------------------------------------------

/** The host asked a silent guest once more. */
export async function keyChanged(
  db: Firestore,
  push: Push,
  eventId: string,
  userId: string,
  before: DocumentData | undefined,
  after: DocumentData | undefined,
): Promise<void> {
  if (!after?.askedAgainAt || before?.askedAgainAt) return;
  const e = (await db.doc(`events/${eventId}`).get()).data();
  if (!e || isOver(e)) return;
  await notify(db, push, {
    key: `still_${eventId}_${userId}_${millis(e.startsAt)}`,
    userId,
    type: "stillComing",
    title: "Still coming?",
    body: `${firstName(e.host?.displayName) || "Your host"} is counting heads for ${e.title}. One tap is enough.`,
    imageUrl: e.coverUrl,
    data: { eventId },
    ping: { kind: "parties", title: "Still coming?", body: dayAndArea(e) },
  });
}

// -- the door ---------------------------------------------------------------------------

/** Hosts, the guests they chose, and whoever has the door job now. */
async function doorPeople(db: Firestore, eventId: string, event: DocumentData, now: number) {
  const [door, members] = await Promise.all([
    db.doc(`events/${eventId}/private/door`).get(),
    membersOf(db, eventId).where("job.kind", "==", "door").get(),
  ]);
  const working = members.docs
    .map((d) => d.data())
    .filter((m) => millis(m.job.startsAt) <= now && millis(m.job.endsAt) > now)
    .map((m) => m.userId as string);
  return [...hostsOf(event), ...((door.data()?.people as string[]) ?? []), ...working];
}

export async function ringChanged(
  db: Firestore,
  push: Push,
  eventId: string,
  userId: string,
  before: DocumentData | undefined,
  after: DocumentData | undefined,
  now = Date.now(),
): Promise<void> {
  if (!after) return;
  if (after.status === "in" && before?.status !== "in") {
    const ref = db.doc(`eventMembers/${eventId}_${userId}`);
    await db.runTransaction(async (tx) => {
      const [member, party] = (await tx.getAll(ref, db.doc(`events/${eventId}`))).map((d) => d.data());
      // A ring left over from the night doesn't make somebody a guest the day after.
      if (member && !member.checkedInAt && party && !isOver(party, now)) tx.update(ref, { checkedInAt: FieldValue.serverTimestamp() });
    });
  }
  if (after.status !== "waiting" || before?.count === after.count) return;
  const e = (await db.doc(`events/${eventId}`).get()).data();
  if (!e) return;
  const people = (await doorPeople(db, eventId, e, now)).filter((id) => id !== userId);
  await pingOnce(db, push, `ring_${eventId}_${userId}_${after.count}_${millis(after.at)}`, eventId, people, {
    kind: "parties",
    title: "Someone is downstairs",
    body: "Open Tipsy to see who it is.",
    data: { eventId, screen: "live" },
  });
}

/** "It's not them." Only the hosts hear it. */
export async function doorAlerted(
  db: Firestore,
  push: Push,
  eventId: string,
  userId: string,
  alert: DocumentData,
): Promise<void> {
  const [event, guest, by] = await db.getAll(
    db.doc(`events/${eventId}`),
    db.doc(`users/${userId}`),
    db.doc(`users/${alert.by}`),
  );
  const e = event.data();
  if (!e) return;
  await Promise.all(
    hostsOf(e).map((hostId) =>
      notify(db, push, {
        key: `door_${eventId}_${userId}_${hostId}`,
        userId: hostId,
        type: "doorAlert",
        title: "Someone else was at the door",
        body: `${firstName(by.data()?.displayName)} went down for ${firstName(guest.data()?.displayName)} and found someone else.`,
        imageUrl: guest.data()?.avatarUrl ?? null,
        data: { eventId },
        ping: { kind: "parties", title: "Someone at the door isn't your guest", body: "Open Tipsy to see." },
      }),
    ),
  );
}

// -- the neighbours -----------------------------------------------------------------------

export async function signalled(
  db: Firestore,
  push: Push,
  token: string,
  slot: string,
  signal: DocumentData | undefined,
): Promise<void> {
  if (!signal) return;
  const [note, owner] = await db.getAll(
    db.doc(`neighbourNotes/${token}`),
    db.doc(`neighbourNotes/${token}/private/owner`),
  );
  const eventId = owner.data()?.eventId as string | undefined;
  const e = eventId && (await db.doc(`events/${eventId}`).get()).data();
  if (!eventId || !e || note.data()?.closed) return;
  await pingOnce(db, push, `note_${token}_${slot}_${signal.kind}`, eventId, hostsOf(e), {
    kind: "parties",
    title: "A note from the building",
    body: signal.kind === "far" ? "Far too loud." : "A bit loud.",
    data: { eventId, screen: "live" },
  });
}

/** The page a neighbour sees carries its own copy of the hours. */
export async function syncNote(db: Firestore, eventId: string, event: DocumentData): Promise<void> {
  const token = (await db.doc(`events/${eventId}/private/neighbour`).get()).data()?.token;
  if (!token) return;
  const ref = db.doc(`neighbourNotes/${token}`);
  if (!(await ref.get()).exists) return;
  await ref.update({
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    ...(event.status === "cancelled" ? { closed: true } : {}),
  });
}

// -- how many are here ----------------------------------------------------------------------

/**
 * One small document, so that a hundred phones don't read a hundred rows for one
 * number. `newcomers` keeps who is new to Tipsy where nobody can read it.
 */
export async function refreshLiveNow(db: Firestore, eventId: string, arrivedId?: string): Promise<void> {
  const here = membersOf(db, eventId).where("checkedInAt", ">", new Timestamp(0, 0));
  const eventRef = db.doc(`events/${eventId}`);
  const newcomersRef = eventRef.collection("private").doc("newcomers");
  await db.runTransaction(async (tx) => {
    const [event, newcomers] = await tx.getAll(eventRef, newcomersRef);
    if (!event.exists) return;
    const attended = arrivedId ? (await tx.get(db.doc(`users/${arrivedId}`))).data()?.stats?.attended : null;
    const { count } = (await tx.get(here.count())).data();
    const ids: string[] = newcomers.data()?.ids ?? [];
    const isNew = arrivedId && !ids.includes(arrivedId) && Number(attended ?? 0) <= 1;
    if (isNew) tx.set(newcomersRef, { ids: [...ids, arrivedId] });
    tx.set(eventRef.collection("live").doc("now"), {
      checkedIn: count,
      newHere: ids.length + (isNew ? 1 : 0),
    });
  });
}

/** Once it is over: how many came, on the party, and how many ever came, on the host. */
export async function countNight(db: Firestore, eventId: string, hostId: string): Promise<void> {
  const here = membersOf(db, eventId).where("checkedInAt", ">", new Timestamp(0, 0)).where("role", "==", "guest");
  const eventRef = db.doc(`events/${eventId}`);
  await db.runTransaction(async (tx) => {
    if (!(await tx.get(eventRef)).exists) return;
    const { count } = (await tx.get(here.count())).data();
    tx.update(eventRef, { "counts.checkedIn": count });
  });
  const userRef = db.doc(`users/${hostId}`);
  const all = db.collection("events").where("hostId", "==", hostId);
  await db.runTransaction(async (tx) => {
    if (!(await tx.get(userRef)).exists) return;
    const { sum } = (await tx.get(all.aggregate({ sum: AggregateField.sum("counts.checkedIn") }))).data();
    tx.update(userRef, { "stats.welcomed": sum ?? 0 });
  });
}

// -- the morning after -------------------------------------------------------------------------

const localParts = (at: number, zone: string) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(at);
  const of = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: of("year"), month: of("month"), day: of("day"), hour: of("hour"), minute: of("minute") };
};

/**
 * The first 11:00, on the party's clock, at least 2 hours after the end. The same
 * for everyone, so it doesn't tell who left when. Same as in src/utils/night.ts.
 */
export function morningAfter(endsAt: number, zone = "Europe/Athens"): number {
  const earliest = endsAt + 2 * HOUR;
  const { year, month, day } = localParts(earliest, zone);
  for (let days = 0; ; days++) {
    const wanted = Date.UTC(year, month - 1, day + days, 11);
    const seen = localParts(wanted, zone);
    // What the clock there shows at 11:00 UTC says how far it is from UTC that day.
    const shown = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute);
    const at = wanted - (shown - wanted);
    if (at >= earliest) return at;
  }
}

/** All notes of a night arrive together, as one entry in the inbox. */
/** The night ended early, so its morning may be earlier too. */
export async function hurryFarewells(db: Firestore, eventId: string, event: DocumentData): Promise<void> {
  const deliverAt = Timestamp.fromMillis(morningAfter(millis(event.endsAt), event.timezone));
  const { docs } = await db.collection("farewells").where("eventId", "==", eventId).get();
  await Promise.all(docs.filter((d) => millis(d.data().deliverAt) > deliverAt.toMillis()).map((d) => d.ref.update({ deliverAt })));
}

export async function deliverFarewells(db: Firestore, push: Push, now = Date.now()): Promise<number> {
  const due = await db.collection("farewells").where("deliverAt", "<=", Timestamp.fromMillis(now)).limit(300).get();
  const parties = new Map<string, typeof due.docs>();
  for (const d of due.docs) {
    const { eventId } = d.data();
    parties.set(eventId, [...(parties.get(eventId) ?? []), d]);
  }
  let delivered = 0;
  for (const [eventId, letters] of parties) {
    const ref = db.doc(`events/${eventId}`);
    const e = (await ref.get()).data();
    const batch = db.batch();
    if (!e || e.status === "cancelled") {
      letters.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      continue;
    }
    // The phone wrote the date before the party ended. This is the real one.
    const deliverAt = morningAfter(millis(e.endsAt), e.timezone);
    if (deliverAt > now) {
      letters.forEach((d) => batch.update(d.ref, { deliverAt: Timestamp.fromMillis(deliverAt) }));
      await batch.commit();
      continue;
    }
    const hidden: string[] = (await db.doc(`users/${e.hostId}/private/hidden`).get()).data()?.ids ?? [];
    const [people, requests] = await Promise.all([
      db.getAll(...letters.map((d) => db.doc(`users/${d.data().userId}`))),
      db.getAll(...letters.map((d) => db.doc(`eventRequests/${eventId}_${d.data().userId}`))),
    ]);
    let count = 0;
    letters.forEach((d, i) => {
      const { userId, note } = d.data();
      const user = people[i].data();
      batch.delete(d.ref);
      // Blocked by the host, everywhere or only from this party.
      if (!user || hidden.includes(userId) || requests[i].data()?.status === "blocked") return;
      count++;
      batch.set(ref.collection("notes").doc(userId), {
        userId,
        user: { displayName: user.displayName, handle: user.handle, avatarUrl: user.avatarUrl ?? null },
        note,
        // Not when it was written: that would say when they left.
        at: Timestamp.fromMillis(deliverAt),
        answeredAt: null,
      });
    });
    await batch.commit();
    delivered += count;
    if (count === 0) continue;
    await Promise.all(
      hostsOf(e).map((userId) =>
        notify(db, push, {
          key: `notes_${eventId}_${userId}`,
          userId,
          type: "farewellNotes",
          title: count === 1 ? "Someone left you a note" : `${count} people left you a note`,
          body: `From ${e.title}. Good morning!`,
          imageUrl: e.coverUrl,
          data: { eventId },
        }),
      ),
    );
  }
  return delivered;
}
