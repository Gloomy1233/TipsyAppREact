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
import { cleanUp, planCleanups } from "./cleanup";
import { leaveRoom } from "./meet";
import { keepRecord } from "./reviews";
import {
  blockedBetween,
  clock,
  dayAndArea,
  firstName,
  HOUR,
  hostsOf,
  JOB_NAMES,
  keyOpensAt,
  membersOf,
  millis,
  notify,
  OVER,
  partyTime,
  tellMembers,
  type Notice,
  type Push,
} from "./core";
import { dropJob, syncJobs } from "./guests";
import { countNight, deliverFarewells, hurryFarewells, refreshLiveNow, syncNote } from "./night";
import { pingRequest, pingWaiting } from "./pings";
import { tooManyRequests } from "./safety";
import { searchKeys } from "./search";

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

/** The owner hears about a comment, once, and not about their own. */
export async function commentWritten(
  db: Firestore,
  push: Push,
  mediaId: string,
  commentId: string,
  before: DocumentData | undefined,
  after: DocumentData | undefined,
): Promise<void> {
  await recountComments(db, mediaId);
  if (before || !after) return;
  const media = (await db.doc(`media/${mediaId}`).get()).data();
  if (!media || media.ownerId === after.userId || (await blockedBetween(db, media.ownerId, after.userId))) return;
  await notify(db, push, {
    key: `comment_${commentId}`,
    userId: media.ownerId,
    type: "mediaComment",
    title: `${after.user?.displayName ?? "Someone"} commented`,
    body: String(after.text).slice(0, 300),
    imageUrl: media.thumbUrl ?? null,
    data: { mediaId, eventId: media.eventId, byId: after.userId },
  });
}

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

const silently = (db: Firestore, requestId: string) =>
  db.doc(`eventRequests/${requestId}`).update({
    status: "cancelled",
    silent: true,
    answeredAt: FieldValue.serverTimestamp(),
  });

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
  if (!row || typeof row.eventId !== "string") return;
  if (before?.job && after && !after.job && after.jobGiven) {
    await jobDropped(db, push, requestId, after, before.job, deliveryId);
  }
  if (before?.status === after?.status) {
    if (!before?.jobGiven && after?.jobGiven) await jobGiven(db, push, after, deliveryId);
    return;
  }
  await recountPending(db, row.eventId);
  // Closed by a block or a limit: nobody is told.
  if (!after || after.silent || typeof after.user?.displayName !== "string") return;
  const event = (await db.doc(`events/${after.eventId}`).get()).data();
  if (!event) return;

  if (after.status === "pending") await keepRecord(db, after.eventId, after.userId);

  const about = { imageUrl: event.coverUrl, data: { eventId: after.eventId } };
  const tellGuest = (type: string, title: string, body: string, ping?: Notice["ping"]) =>
    notify(db, push, { ...about, key: `${deliveryId}_${after.userId}`, userId: after.userId, type, title, body, ping });
  const tellHosts = (type: string, title: string, body: string, data: Record<string, string> = {}, key?: string) =>
    Promise.all(
      hostsOf(event).map((userId) =>
        notify(db, push, {
          key: key ? `${key}_${userId}` : `${deliveryId}_${userId}`,
          userId,
          type,
          title,
          body,
          imageUrl: after.user.avatarUrl ?? null,
          data: { ...about.data, byId: after.userId, ...data },
        }),
      ),
    );

  if (after.status === "pending") {
    if (await tooManyRequests(db, after.userId)) return void (await silently(db, requestId));
    const friends = after.plusOnes ? ` (+${after.plusOnes})` : "";
    const isNews = await tellHosts(
      "newRequest",
      `${after.user.displayName} wants to come`,
      `They want to come to ${event.title}${friends}.`,
      { requestId },
      // Asking, taking it back and asking again tells them once a day.
      `request_${requestId}_${Math.floor(Date.now() / (24 * HOUR))}`,
    );
    if (isNews.some(Boolean)) await pingRequest(db, push, after.eventId, event);
  } else if (after.status === "approved") {
    if (after.byKey) {
      // They let themselves in, so it is the host who doesn't know yet.
      await tellHosts(
        "guestNews",
        `${firstName(after.user.displayName)} is on the list`,
        `They used the code ${after.invitedBy?.displayName ?? "you"} sent for ${event.title}.`,
      );
      return;
    }
    const opensAt = keyOpensAt(event);
    const address =
      opensAt !== null && opensAt > Date.now()
        ? `The address opens ${clock(opensAt, event)}, once you say you're still coming.`
        : "The address is on its page.";
    await tellGuest("requestApproved", "You're in! 🎊", `${event.title} is open to you. ${address}`, {
      kind: "parties",
      title: "You're in",
      body: dayAndArea(event),
    });
  } else if (after.status === "rejected") {
    await tellGuest(
      "requestRejected",
      "No spot this time",
      `The host couldn't fit you into ${event.title} this time.`,
    );
  } else if (after.status === "blocked" && before?.status === "approved") {
    await tellGuest("requestRejected", "You're off the guest list", `The host removed you from ${event.title}.`);
  } else if (after.status === "cancelled" && before?.status === "approved") {
    if (after.takenBack) {
      await tellGuest(
        "requestRejected",
        "The host took your spot back",
        `The host of ${event.title} didn't hear if you're still coming. Still up for it? Just ask again.`,
      );
    } else if (after.left) {
      const spots = 1 + Number(after.plusOnes ?? 0);
      await tellHosts(
        "guestNews",
        `${firstName(after.user.displayName)} can't make it`,
        `${spots === 1 ? "One spot is" : `${spots} spots are`} free again at ${event.title}.`,
      );
    }
  }
}

/** The host said yes to an offer. When it comes with the approval, "You're in" is enough. */
async function jobGiven(db: Firestore, push: Push, request: DocumentData, deliveryId: string) {
  const event = (await db.doc(`events/${request.eventId}`).get()).data();
  if (!event) return;
  await notify(db, push, {
    key: `${deliveryId}_job`,
    userId: request.userId,
    type: "job",
    title: "You got the job",
    body: `You have ${JOB_NAMES[request.job] ?? "a job"} at ${event.title}. The time is on its page.`,
    imageUrl: event.coverUrl,
    data: { eventId: request.eventId },
  });
}

async function jobDropped(
  db: Firestore,
  push: Push,
  requestId: string,
  request: DocumentData,
  kind: string,
  deliveryId: string,
) {
  if (!(await dropJob(db, requestId, kind))) return;
  const event = (await db.doc(`events/${request.eventId}`).get()).data();
  if (!event) return;
  await Promise.all(
    hostsOf(event).map((userId) =>
      notify(db, push, {
        key: `${deliveryId}_job_${userId}`,
        userId,
        type: "job",
        title: `${firstName(request.user?.displayName)} can't do the job`,
        body: `Somebody else can take ${JOB_NAMES[kind] ?? "it"} at ${event.title}. They're still coming.`,
        imageUrl: request.user?.avatarUrl ?? null,
        data: { eventId: request.eventId },
      }),
    ),
  );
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
  if (before && !after) await leaveRoom(db, row.eventId, row.userId);
  // Being there is what counts, not being approved.
  if (millis(before?.checkedInAt) !== millis(after?.checkedInAt)) {
    await recountAttended(db, row.userId);
    await refreshLiveNow(db, row.eventId, after?.checkedInAt ? row.userId : undefined);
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
  // A party's chat is loud enough without pings. One per direct chat until it is opened.
  if (chat?.type !== "dm") return;
  const muted = new Set<string>(chat.mutedBy ?? []);
  await Promise.all(
    (chat.participantIds as string[])
      .filter((id) => id !== message.senderId && !muted.has(id))
      .filter((id) => !chat.unread?.[id] && millis(chat.readAt?.[id]) < millis(message.createdAt))
      .map((userId) =>
        push({
          userId,
          kind: "messages",
          title: `${firstName(message.sender?.displayName) || "Someone"} sent you a message`,
          body: "Open Tipsy to read it.",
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
  const hidden: string[] = (await db.doc(`users/${event.hostId}/private/hidden`).get()).data()?.ids ?? [];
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
    [event.hostId, ...hidden],
  );
}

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
      ping: { kind: "parties", title: "New address", body: dayAndArea(e) },
    },
    [e.hostId],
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
      ping: { kind: "parties" as const, title: "Party called off", body: dayAndArea(after) },
    };
    await tellMembers(db, push, eventId, notice, [after.hostId]);
    await Promise.all(
      waiting.map((userId) => notify(db, push, { ...notice, key: `${notice.key}_${userId}`, userId })),
    );
    await recountHosted(db, after.hostId);
    await planCleanups(db, eventId, after, now);
  }

  // "Close the night" ends it now. Everything else waits for the clock.
  if (after.status === "live" && millis(before.endsAt) !== millis(after.endsAt) && millis(after.endsAt) <= now) {
    await ref.update({ status: "ended" });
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
    await countNight(db, eventId, after.hostId);
    await hurryFarewells(db, eventId, after);
    await planCleanups(db, eventId, after, now);
  }

  // The host moved the start: it isn't live yet, and the reminder is due again.
  if (millis(before.startsAt) !== millis(after.startsAt) && millis(after.startsAt) > now) {
    const fix: Record<string, unknown> = {};
    if (after.status === "live") fix.status = "upcoming";
    if (after.reminderSent) fix.reminderSent = false;
    if (Object.keys(fix).length > 0) await ref.update(fix);
    // A yes for Saturday isn't a yes for Sunday. If the key is open already, it stays open.
    if ((keyOpensAt(after) ?? 0) > now) await db.recursiveDelete(ref.collection("keys"));
    if (!OVER.includes(after.status)) {
      await tellMembers(
        db,
        push,
        eventId,
        {
          ...about,
          // With the moment of the change: moved back and forth, the last move is news too.
          key: `time_${eventId}_${millis(after.startsAt)}_${millis(after.updatedAt)}`,
          type: "eventUpdated",
          title: "New time",
          body: `${after.title} now starts ${partyTime(after)}.`,
          ping: { kind: "parties", title: "New time", body: `Now ${partyTime(after)}.` },
        },
        [after.hostId],
      );
    }
  }

  const moved =
    millis(before.startsAt) !== millis(after.startsAt) || millis(before.endsAt) !== millis(after.endsAt);
  if (moved || became("cancelled")) await syncNote(db, eventId, after);
  if (moved || JSON.stringify(before.jobs ?? {}) !== JSON.stringify(after.jobs ?? {})) {
    if (!OVER.includes(after.status)) await syncJobs(db, eventId);
  }

  if (before.title !== after.title || before.coverUrl !== after.coverUrl) {
    const chatRef = db.doc(`chats/event_${eventId}`);
    if ((await chatRef.get()).exists) {
      await chatRef.update({ name: after.title, photoUrl: after.coverUrl });
    }
  }
  if (before.visibility !== after.visibility) await refreshGuestPreview(db, eventId);
}

/** Starts and ends parties by the clock, and sends and tidies what is due. Runs every 5 minutes. */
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
  return {
    started: starting.size,
    ended: ending.size,
    reminded,
    waiting: await pingWaiting(db, push, now),
    notes: await deliverFarewells(db, push, now),
    cleaned: await cleanUp(db, now),
  };
}

// -- people --------------------------------------------------------------------------------

/** What a person can be found by. Written here, so nobody can answer to someone else's name. */
export async function refreshSearch(db: Firestore, userId: string, user: DocumentData): Promise<void> {
  const keys = searchKeys(user.displayName, user.handle);
  if (JSON.stringify(user.searchKeys) !== JSON.stringify(keys)) {
    await db.doc(`users/${userId}`).update({ searchKeys: keys });
  }
}

/** Name and photo are copied to where they are listed. Keep the copies current. */
export async function userChanged(
  db: Firestore,
  userId: string,
  before: DocumentData,
  after: DocumentData,
): Promise<void> {
  const same = (key: string) => before[key] === after[key];
  if (same("displayName") && same("avatarUrl") && same("handle")) return;
  await refreshSearch(db, userId, after);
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
