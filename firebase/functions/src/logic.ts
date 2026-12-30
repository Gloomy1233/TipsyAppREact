/**
 * What the server does, without the triggers around it, so that
 * firebase/tests/functions.test.mjs can run it against the emulator.
 *
 * A trigger can be delivered twice. Counters are therefore counted again
 * instead of incremented, and a notification has a fixed id.
 */
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type Firestore,
  type Query,
} from "firebase-admin/firestore";

const HOUR = 3_600_000;

export interface Notice {
  /** The same key is only ever delivered once. */
  key: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  imageUrl?: string | null;
  data?: Record<string, string>;
}

/** Sends one push. Injected, so tests never talk to FCM. */
export type Push = (notice: Omit<Notice, "key">) => Promise<void>;

const millis = (value: unknown): number =>
  value instanceof Timestamp ? value.toMillis() : 0;

// -- notifications ------------------------------------------------------------

/** Adds it to the person's inbox and pushes it. Does nothing the second time. */
export async function notify(db: Firestore, push: Push, notice: Notice): Promise<void> {
  const { key, ...rest } = notice;
  try {
    await db.doc(`notifications/${key.replace(/\//g, "_")}`).create({
      ...rest,
      imageUrl: rest.imageUrl ?? null,
      data: rest.data ?? {},
      read: false,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (e) {
    if ((e as { code?: number }).code === 6) return; // already exists
    throw e;
  }
  await push(rest);
}

const rowsOf = async (query: Query) => (await query.get()).docs.map((d) => d.data());

const membersOf = (db: Firestore, eventId: string) =>
  db.collection("eventMembers").where("eventId", "==", eventId);

const tellMembers = async (
  db: Firestore,
  push: Push,
  eventId: string,
  notice: Omit<Notice, "userId">,
  except?: string,
) => {
  const members = await rowsOf(membersOf(db, eventId));
  await Promise.all(
    members
      .filter((m) => m.userId !== except)
      .map((m) => notify(db, push, { ...notice, key: `${notice.key}_${m.userId}`, userId: m.userId })),
  );
};

// -- counters -------------------------------------------------------------------

/** Counts the rows and stores the number. The transaction keeps two runs in order. */
async function recount(db: Firestore, path: string, field: string, rows: Query): Promise<void> {
  const ref = db.doc(path);
  await db.runTransaction(async (tx) => {
    if (!(await tx.get(ref)).exists) return;
    const { count } = (await tx.get(rows.count())).data();
    tx.update(ref, { [field]: count });
  });
}

export const recountPending = (db: Firestore, eventId: string) =>
  recount(
    db,
    `events/${eventId}`,
    "counts.pending",
    db.collection("eventRequests").where("eventId", "==", eventId).where("status", "==", "pending"),
  );

export const recountMedia = (db: Firestore, eventId: string) =>
  recount(db, `events/${eventId}`, "counts.media", db.collection("media").where("eventId", "==", eventId));

export const recountComments = (db: Firestore, mediaId: string) =>
  recount(db, `media/${mediaId}`, "commentCount", db.collection(`media/${mediaId}/comments`));

export const recountHosted = (db: Firestore, userId: string) =>
  recount(
    db,
    `users/${userId}`,
    "stats.hosted",
    db.collection("events").where("hostId", "==", userId).where("status", "in", ["upcoming", "live", "ended"]),
  );

export const recountAttended = (db: Firestore, userId: string) =>
  recount(
    db,
    `users/${userId}`,
    "stats.attended",
    db
      .collection("eventMembers")
      .where("userId", "==", userId)
      .where("role", "==", "guest")
      .where("checkedInAt", ">", new Timestamp(0, 0)),
  );

// -- requests ---------------------------------------------------------------------

export type Decision = "approved" | "rejected" | "blocked";

/** Refusals the app explains to the host. `code` is the callable error code. */
export class Refused extends Error {
  constructor(
    readonly code: "permission-denied" | "not-found" | "failed-precondition" | "invalid-argument",
    readonly reason: string,
    readonly left = 0,
  ) {
    super(reason);
  }
}

/**
 * The host's answer to a request, or removing a guest ("blocked" after
 * "approved"). Reads and writes together, so two hosts, or two taps, can't
 * let in more people than fit.
 */
export async function decide(
  db: Firestore,
  actorId: string,
  requestId: string,
  decision: Decision,
): Promise<void> {
  if (!["approved", "rejected", "blocked"].includes(decision) || !requestId || requestId.includes("/")) {
    throw new Refused("invalid-argument", "bad-request");
  }
  await db.runTransaction(async (tx) => {
    const requestRef = db.doc(`eventRequests/${requestId}`);
    const request = (await tx.get(requestRef)).data();
    if (!request) throw new Refused("not-found", "no-request");
    const eventRef = db.doc(`events/${request.eventId}`);
    const event = (await tx.get(eventRef)).data();
    if (!event) throw new Refused("not-found", "no-event");
    if (event.hostId !== actorId && !(event.coHostIds ?? []).includes(actorId)) {
      throw new Refused("permission-denied", "not-host");
    }
    if (request.status === decision) return;
    // A guest can still be taken off the list, and someone the host passed on can still be let in.
    const changesMind =
      (decision === "blocked" && request.status === "approved") ||
      (decision === "approved" && request.status === "rejected");
    if (request.status !== "pending" && !changesMind) {
      throw new Refused("failed-precondition", "already-answered");
    }
    if (event.status === "cancelled" || event.status === "ended" || millis(event.endsAt) <= Date.now()) {
      throw new Refused("failed-precondition", "over");
    }

    const { userId } = request;
    const people = 1 + Number(request.plusOnes ?? 0);
    const memberRef = db.doc(`eventMembers/${request.eventId}_${userId}`);
    const chatRef = db.doc(`chats/event_${request.eventId}`);
    const chat = await tx.get(chatRef);

    if (decision === "approved") {
      const left = event.capacity - event.counts.approved;
      if (people > left) throw new Refused("failed-precondition", "full", Math.max(0, left));
      const { displayName, handle, avatarUrl } = request.user;
      // This row is what unlocks the address, the wall and live mode.
      tx.set(memberRef, {
        eventId: request.eventId,
        userId,
        role: "guest",
        user: { displayName, handle, avatarUrl },
        plusOnes: people - 1,
        checkedInAt: null,
        joinedAt: FieldValue.serverTimestamp(),
      });
      tx.update(eventRef, { "counts.approved": FieldValue.increment(people) });
      if (chat.exists) {
        tx.update(chatRef, {
          participantIds: FieldValue.arrayUnion(userId),
          [`participants.${userId}`]: { displayName, avatarUrl },
        });
      }
    } else if (request.status === "approved") {
      tx.delete(memberRef);
      tx.update(eventRef, { "counts.approved": FieldValue.increment(-people) });
      if (chat.exists) {
        tx.update(chatRef, {
          participantIds: FieldValue.arrayRemove(userId),
          [`participants.${userId}`]: FieldValue.delete(),
          [`unread.${userId}`]: FieldValue.delete(),
          [`typing.${userId}`]: FieldValue.delete(),
        });
      }
    }
    tx.update(requestRef, { status: decision, answeredAt: FieldValue.serverTimestamp() });
  });
}

/** A request was made, taken back, asked again or answered. */
export async function requestChanged(
  db: Firestore,
  push: Push,
  requestId: string,
  before: DocumentData | undefined,
  after: DocumentData | undefined,
  deliveryId: string,
): Promise<void> {
  const row = after ?? before;
  if (!row || typeof row.eventId !== "string" || before?.status === after?.status) return;
  await recountPending(db, row.eventId);
  if (!after || typeof after.user?.displayName !== "string") return;
  const event = (await db.doc(`events/${after.eventId}`).get()).data();
  if (!event) return;

  const tell = (userId: string, type: string, title: string, body: string, imageUrl: string | null) =>
    notify(db, push, {
      key: `${deliveryId}_${userId}`,
      userId,
      type,
      title,
      body,
      imageUrl,
      data: type === "newRequest" ? { eventId: after.eventId, requestId } : { eventId: after.eventId },
    });

  if (after.status === "pending") {
    const friends = after.plusOnes ? ` (+${after.plusOnes})` : "";
    const hosts = [event.hostId, ...(event.coHostIds ?? [])];
    await Promise.all(
      hosts.map((id) =>
        tell(
          id,
          "newRequest",
          `${after.user.displayName} is knocking`,
          `They want to come to ${event.title}${friends}.`,
          after.user.avatarUrl ?? null,
        ),
      ),
    );
  } else if (after.status === "approved") {
    await tell(
      after.userId,
      "requestApproved",
      "You're in! 🎊",
      `${event.title} is open to you. The address is on its page.`,
      event.coverUrl,
    );
  } else if (after.status === "rejected") {
    await tell(
      after.userId,
      "requestRejected",
      "No spot this time",
      `The host couldn't fit you into ${event.title} this time.`,
      event.coverUrl,
    );
  } else if (after.status === "blocked" && before?.status === "approved") {
    await tell(
      after.userId,
      "requestRejected",
      "You're off the guest list",
      `The host removed you from ${event.title}.`,
      event.coverUrl,
    );
  }
}

// -- guest list ---------------------------------------------------------------------

/**
 * People outside a public party see a few faces and a number, never the list:
 * the list says who was where, and when.
 */
export async function refreshGuestPreview(db: Firestore, eventId: string): Promise<void> {
  const ref = db.doc(`events/${eventId}`);
  await db.runTransaction(async (tx) => {
    const event = (await tx.get(ref)).data();
    if (!event) return;
    const faces =
      event.visibility === "public"
        ? (await tx.get(membersOf(db, eventId).orderBy("joinedAt", "asc").limit(6))).docs
            .map((d) => d.data().user)
            .map((u) => ({
              displayName: String(u?.displayName ?? "").split(" ")[0],
              avatarUrl: u?.avatarUrl ?? null,
            }))
        : [];
    if (JSON.stringify(event.guestPreview ?? []) !== JSON.stringify(faces)) {
      tx.update(ref, { guestPreview: faces });
    }
  });
}

export async function memberChanged(
  db: Firestore,
  before: DocumentData | undefined,
  after: DocumentData | undefined,
): Promise<void> {
  const row = after ?? before;
  if (!row) return;
  const faceChanged = JSON.stringify(before?.user) !== JSON.stringify(after?.user);
  if (!before || !after || faceChanged) await refreshGuestPreview(db, row.eventId);
  // Being there is what counts, not being approved.
  if (millis(before?.checkedInAt) !== millis(after?.checkedInAt)) {
    await recountAttended(db, row.userId);
  }
}

// -- chat ---------------------------------------------------------------------------

export async function messageCreated(
  db: Firestore,
  push: Push,
  chatId: string,
  messageId: string,
  message: DocumentData,
): Promise<void> {
  const ref = db.doc(`chats/${chatId}`);
  const preview =
    message.type === "image"
      ? "📷 Photo"
      : message.type === "video"
        ? "🎥 Video"
        : String(message.text).slice(0, 300);

  const chat = await db.runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data();
    if (!data || data.lastMessage?.id === messageId) return null;
    const at = millis(message.createdAt);
    const updates: Record<string, unknown> = {
      [`typing.${message.senderId}`]: FieldValue.delete(),
    };
    if (at >= millis(data.lastMessage?.at)) {
      updates.lastMessage = {
        id: messageId,
        text: preview,
        senderId: message.senderId,
        type: message.type,
        at: message.createdAt,
      };
      updates.updatedAt = FieldValue.serverTimestamp();
    }
    for (const id of data.participantIds as string[]) {
      // Someone looking at the chat has read it before this runs.
      if (id !== message.senderId && millis(data.readAt?.[id]) < at) {
        updates[`unread.${id}`] = FieldValue.increment(1);
      }
    }
    tx.update(ref, updates);
    return data;
  });
  if (!chat) return;

  // A push only. The chat list already shows it, and a busy chat would bury
  // "You're in" in the inbox.
  const muted = new Set<string>(chat.mutedBy ?? []);
  const name = message.sender?.displayName ?? "New message";
  await Promise.all(
    (chat.participantIds as string[])
      .filter((id) => id !== message.senderId && !muted.has(id))
      .map((userId) =>
        push({
          userId,
          type: "message",
          title: chat.type === "dm" ? name : `${name} · ${chat.name}`,
          body: preview,
          imageUrl: message.sender?.avatarUrl ?? null,
          data: { chatId },
        }),
      ),
  );
}

// -- events ----------------------------------------------------------------------------

/** Nobody waits for an answer that can't come anymore. */
async function closePending(db: Firestore, eventId: string): Promise<string[]> {
  const open = await db
    .collection("eventRequests")
    .where("eventId", "==", eventId)
    .where("status", "==", "pending")
    .get();
  const writer = db.bulkWriter();
  for (const d of open.docs) {
    void writer.update(d.ref, { status: "cancelled", answeredAt: FieldValue.serverTimestamp() });
  }
  await writer.close();
  return open.docs.map((d) => d.data().userId as string);
}

/** The album stays where it is. The earlier party only says who else may look. */
const openAlbum = (db: Firestore, earlierId: string, laterId: string, hostId: string) =>
  db.runTransaction(async (tx) => {
    const ref = db.doc(`events/${earlierId}`);
    const earlier = (await tx.get(ref)).data();
    if (earlier?.hostId !== hostId) return;
    const others = ((earlier.albumOpenTo ?? []) as string[]).filter((id) => id !== laterId);
    tx.update(ref, { albumOpenTo: [laterId, ...others].slice(0, 3) });
  });

/** The party is back: its guests may see last time's album, and last time's guests hear it first. */
export async function hostedAgain(
  db: Firestore,
  push: Push,
  eventId: string,
  event: DocumentData,
): Promise<void> {
  if (!event.previous?.id) return;
  if (event.previous.albumShared) await openAlbum(db, event.previous.id, eventId, event.hostId);
  // Whoever can't find it shouldn't hear about it either.
  if (event.visibility === "inviteOnly") return;
  await tellMembers(
    db,
    push,
    event.previous.id,
    {
      imageUrl: event.coverUrl,
      data: { eventId },
      key: `again_${eventId}`,
      type: "hostedAgain",
      title: `${event.host.displayName.split(" ")[0]} is hosting again`,
      body: `You were at ${event.previous.title}, so you hear it first: ${event.title}.${event.previous.albumShared ? " Its guests can see your album too." : ""}`,
    },
    event.hostId,
  );
}

/** Which switch in the app's settings a notice belongs to. Same list as src/utils/news.ts. */
const KIND: Record<string, string> = {
  newRequest: "hosting",
  eventReminder: "going",
  eventLive: "going",
  eventUpdated: "going",
  announcement: "going",
  friendRequest: "friends",
  friendAccepted: "friends",
  newFollower: "friends",
  mediaLike: "memories",
  mediaComment: "memories",
  nearbyEvent: "nearby",
  hostedAgain: "nearby",
};

export const wanted = (type: string, quiet: unknown): boolean =>
  !(Array.isArray(quiet) && KIND[type] && quiet.includes(KIND[type]));

const OVER = ["ended", "cancelled"];

/** When a party starts, on its own clock. */
const partyTime = (e: DocumentData) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: e.timezone ?? "Europe/Athens",
  }).format(millis(e.startsAt));

/** The exact address is a document of its own, so it has a trigger of its own. */
export async function addressChanged(
  db: Firestore,
  push: Push,
  eventId: string,
  before: DocumentData,
  after: DocumentData,
  changeId: string,
): Promise<void> {
  if (before.address === after.address) return;
  const e = (await db.doc(`events/${eventId}`).get()).data();
  if (!e || OVER.includes(e.status)) return;
  await tellMembers(
    db,
    push,
    eventId,
    {
      key: `address_${eventId}_${changeId}`,
      type: "eventUpdated",
      title: "New address",
      body: `${e.title} has moved. The new address is on its page.`,
      imageUrl: e.coverUrl,
      data: { eventId },
    },
    e.hostId,
  );
}

export async function eventChanged(
  db: Firestore,
  push: Push,
  eventId: string,
  before: DocumentData,
  after: DocumentData,
  now = Date.now(),
): Promise<void> {
  const ref = db.doc(`events/${eventId}`);
  const became = (status: string) => before.status !== status && after.status === status;
  const about = { imageUrl: after.coverUrl, data: { eventId } };

  if (became("cancelled")) {
    const waiting = await closePending(db, eventId);
    const notice = {
      ...about,
      key: `cancelled_${eventId}`,
      type: "eventCancelled",
      title: "Party called off",
      body: `${after.title} isn't happening. The host called it off.`,
    };
    await tellMembers(db, push, eventId, notice, after.hostId);
    await Promise.all(
      waiting.map((userId) => notify(db, push, { ...notice, key: `${notice.key}_${userId}`, userId })),
    );
    await recountHosted(db, after.hostId);
  }

  // Not for a party that started long ago: the job may be catching up.
  if (became("live") && millis(after.startsAt) > now - HOUR) {
    await tellMembers(db, push, eventId, {
      ...about,
      key: `live_${eventId}_${millis(after.startsAt)}`,
      type: "eventLive",
      title: `${after.title} is live 🎉`,
      body: "Doors are open. See who's already there.",
    });
  }

  if (became("ended")) {
    await closePending(db, eventId);
    // Emojis that floated by once. Nobody can see them again.
    await db.recursiveDelete(ref.collection("reactions"));
  }

  // The host moved the start: it isn't live yet, and the reminder is due again.
  if (millis(before.startsAt) !== millis(after.startsAt) && millis(after.startsAt) > now) {
    const fix: Record<string, unknown> = {};
    if (after.status === "live") fix.status = "upcoming";
    if (after.reminderSent) fix.reminderSent = false;
    if (Object.keys(fix).length > 0) await ref.update(fix);
    if (!OVER.includes(after.status)) {
      await tellMembers(
        db,
        push,
        eventId,
        {
          ...about,
          key: `time_${eventId}_${millis(after.startsAt)}`,
          type: "eventUpdated",
          title: "New time",
          body: `${after.title} now starts ${partyTime(after)}.`,
        },
        after.hostId,
      );
    }
  }

  if (before.title !== after.title || before.coverUrl !== after.coverUrl) {
    const chatRef = db.doc(`chats/event_${eventId}`);
    if ((await chatRef.get()).exists) {
      await chatRef.update({ name: after.title, photoUrl: after.coverUrl });
    }
  }
  if (before.visibility !== after.visibility) await refreshGuestPreview(db, eventId);
}

/** Starts and ends parties by the clock and sends reminders. Runs every 5 minutes. */
export async function tick(db: Firestore, push: Push, now = Date.now()) {
  const events = db.collection("events");
  const at = Timestamp.fromMillis(now);

  const starting = await events.where("status", "==", "upcoming").where("startsAt", "<=", at).limit(200).get();
  for (const d of starting.docs) {
    await d.ref.update({ status: millis(d.data().endsAt) <= now ? "ended" : "live" });
  }

  const ending = await events.where("status", "==", "live").where("endsAt", "<=", at).limit(200).get();
  for (const d of ending.docs) await d.ref.update({ status: "ended" });

  const soon = await events
    .where("status", "==", "upcoming")
    .where("startsAt", ">", at)
    .where("startsAt", "<=", Timestamp.fromMillis(now + HOUR))
    .limit(100)
    .get();
  let reminded = 0;
  for (const d of soon.docs) {
    const e = d.data();
    if (e.reminderSent) continue;
    await tellMembers(db, push, d.id, {
      key: `reminder_${d.id}_${millis(e.startsAt)}`,
      type: "eventReminder",
      title: `${e.title} starts soon ⏰`,
      body: "Doors open within the hour. Time to get ready!",
      imageUrl: e.coverUrl,
      data: { eventId: d.id },
    });
    // Afterwards: if sending fails halfway, the next run finishes it.
    await d.ref.update({ reminderSent: true });
    reminded++;
  }
  return { started: starting.size, ended: ending.size, reminded };
}

// -- people --------------------------------------------------------------------------------

/** Name and photo are copied to where they are listed. Keep the copies current. */
export async function userChanged(
  db: Firestore,
  userId: string,
  before: DocumentData,
  after: DocumentData,
): Promise<void> {
  const same = (key: string) => before[key] === after[key];
  if (same("displayName") && same("avatarUrl") && same("handle")) return;
  const face = { displayName: after.displayName, avatarUrl: after.avatarUrl };
  const person = { ...face, handle: after.handle };

  const [events, rows, requests, chats, friends] = await Promise.all([
    db.collection("events").where("hostId", "==", userId).where("status", "in", ["upcoming", "live"]).get(),
    db.collection("eventMembers").where("userId", "==", userId).get(),
    db.collection("eventRequests").where("userId", "==", userId).where("status", "==", "pending").get(),
    db.collection("chats").where("participantIds", "array-contains", userId).get(),
    db.collection("friends").where("userIds", "array-contains", userId).get(),
  ]);
  const writer = db.bulkWriter();
  const copy = (prefix: string, values: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(values).map(([k, v]) => [`${prefix}.${k}`, v]));
  for (const d of events.docs) void writer.update(d.ref, copy("host", person));
  for (const d of [...rows.docs, ...requests.docs]) void writer.update(d.ref, copy("user", person));
  for (const d of chats.docs) void writer.update(d.ref, { [`participants.${userId}`]: face });
  for (const d of friends.docs) void writer.update(d.ref, { [`users.${userId}`]: person });
  await writer.close();
}

// -- files ----------------------------------------------------------------------------------

/** Where the app put the file of a photo or story. The ids say it, so old ones work too. */
export const filesOfMedia = (mediaId: string, media: DocumentData) =>
  ["jpg", "mp4", "thumb.jpg"].map((ext) => `media/${media.eventId}/${mediaId}.${ext}`);

export const filesOfStory = (storyId: string, story: DocumentData) =>
  ["jpg", "mp4"].map((ext) => `stories/${story.ownerId}/${storyId}.${ext}`);
