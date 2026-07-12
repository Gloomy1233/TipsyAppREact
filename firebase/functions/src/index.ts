/**
 * Tipsy Cloud Functions.
 *
 * All privileged mutations live here: request decisions, counters,
 * notification fan-out, chat metadata, media processing hooks and
 * scheduled event-state transitions. Clients only ever flip small,
 * rule-guarded fields; functions do the rest atomically.
 */
import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import {
  onDocumentCreated,
  onDocumentUpdated,
} from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions";

initializeApp();
const db = getFirestore();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface NotificationInput {
  userId: string;
  type: string;
  title: string;
  body: string;
  imageUrl?: string | null;
  data?: Record<string, string>;
}

/** Writes the in-app notification and pushes over FCM if tokens exist. */
async function notify(input: NotificationInput): Promise<void> {
  await db.collection("notifications").add({
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    imageUrl: input.imageUrl ?? null,
    data: input.data ?? {},
    read: false,
    createdAt: FieldValue.serverTimestamp(),
  });

  const userSnap = await db.doc(`users/${input.userId}`).get();
  const user = userSnap.data();
  if (!user?.settings?.pushEnabled) return;
  const tokens: string[] = user?.fcmTokens ?? [];
  if (tokens.length === 0) return;

  const res = await getMessaging().sendEachForMulticast({
    tokens,
    notification: { title: input.title, body: input.body },
    data: input.data ?? {},
    android: { priority: "high" },
    apns: { payload: { aps: { sound: "default", badge: 1 } } },
  });

  // Prune dead tokens so the array stays healthy.
  const dead: string[] = [];
  res.responses.forEach((r, i) => {
    if (
      r.error &&
      ["messaging/registration-token-not-registered",
        "messaging/invalid-registration-token"].includes(r.error.code)
    ) {
      dead.push(tokens[i]);
    }
  });
  if (dead.length > 0) {
    await userSnap.ref.update({ fcmTokens: FieldValue.arrayRemove(...dead) });
  }
}

// ---------------------------------------------------------------------------
// Event requests
// ---------------------------------------------------------------------------

export const onRequestCreated = onDocumentCreated(
  "eventRequests/{requestId}",
  async (event) => {
    const request = event.data?.data();
    if (!request || request.status !== "pending") return;

    const eventRef = db.doc(`events/${request.eventId}`);
    await eventRef.update({ "counts.pending": FieldValue.increment(1) });

    const eventSnap = await eventRef.get();
    const e = eventSnap.data();
    if (!e) return;

    await notify({
      userId: e.hostId,
      type: "newRequest",
      title: "New join request",
      body: `${request.user.displayName} wants to join ${e.title}${
        request.plusOnes ? ` (+${request.plusOnes})` : ""
      }.`,
      imageUrl: request.user.avatarUrl,
      data: { eventId: request.eventId, requestId: event.params.requestId },
    });
  },
);

export const onRequestDecided = onDocumentUpdated(
  "eventRequests/{requestId}",
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;
    if (before.status !== "pending" || after.status === "pending") return;

    const eventRef = db.doc(`events/${after.eventId}`);
    const eventSnap = await eventRef.get();
    const e = eventSnap.data();
    if (!e) return;

    const decrementPending = { "counts.pending": FieldValue.increment(-1) };

    if (after.status === "approved") {
      const plusOnes = Number(after.plusOnes ?? 0);
      await db.runTransaction(async (tx) => {
        tx.update(eventRef, {
          ...decrementPending,
          "counts.approved": FieldValue.increment(1 + plusOnes),
        });
        // membership doc unlocks the private address subdocument
        tx.set(db.doc(`eventMembers/${after.eventId}_${after.userId}`), {
          eventId: after.eventId,
          userId: after.userId,
          role: "guest",
          user: {
            displayName: after.user.displayName,
            handle: after.user.handle,
            avatarUrl: after.user.avatarUrl,
          },
          checkedInAt: null,
          joinedAt: FieldValue.serverTimestamp(),
        });
        // join the event group chat
        tx.update(db.doc(`chats/event_${after.eventId}`), {
          participantIds: FieldValue.arrayUnion(after.userId),
          [`participants.${after.userId}`]: {
            displayName: after.user.displayName,
            avatarUrl: after.user.avatarUrl,
          },
        });
        tx.update(db.doc(`users/${after.userId}`), {
          "stats.attended": FieldValue.increment(1),
        });
      });

      await notify({
        userId: after.userId,
        type: "requestApproved",
        title: "You're in! 🎊",
        body: `Your request for ${e.title} was approved. Address unlocked.`,
        imageUrl: e.coverUrl,
        data: { eventId: after.eventId },
      });
    } else if (after.status === "rejected" || after.status === "blocked") {
      await eventRef.update(decrementPending);
      if (after.status === "rejected") {
        await notify({
          userId: after.userId,
          type: "requestRejected",
          title: "Request declined",
          body: `The host couldn't fit you into ${e.title} this time.`,
          imageUrl: e.coverUrl,
          data: { eventId: after.eventId },
        });
      }
    } else if (after.status === "cancelled") {
      await eventRef.update(decrementPending);
    }
  },
);

// ---------------------------------------------------------------------------
// Chat messages: lastMessage, unread counters, push
// ---------------------------------------------------------------------------

export const onMessageCreated = onDocumentCreated(
  "chats/{chatId}/messages/{messageId}",
  async (event) => {
    const message = event.data?.data();
    if (!message) return;
    const chatRef = db.doc(`chats/${event.params.chatId}`);
    const chatSnap = await chatRef.get();
    const chat = chatSnap.data();
    if (!chat) return;

    const previewText =
      message.type === "image"
        ? "📷 Photo"
        : message.type === "video"
          ? "🎥 Video"
          : String(message.text).slice(0, 300);

    const updates: Record<string, unknown> = {
      lastMessage: {
        text: previewText,
        senderId: message.senderId,
        type: message.type,
        at: message.createdAt ?? FieldValue.serverTimestamp(),
      },
      updatedAt: FieldValue.serverTimestamp(),
      [`typing.${message.senderId}`]: FieldValue.delete(),
    };
    const recipients: string[] = (chat.participantIds ?? []).filter(
      (id: string) => id !== message.senderId,
    );
    for (const id of recipients) {
      updates[`unread.${id}`] = FieldValue.increment(1);
    }
    await chatRef.update(updates);

    // Push to recipients who haven't muted the chat.
    const muted = new Set<string>(chat.mutedBy ?? []);
    const chatName =
      chat.type === "dm"
        ? message.sender?.displayName
        : `${message.sender?.displayName} · ${chat.name}`;
    await Promise.all(
      recipients
        .filter((id) => !muted.has(id))
        .map((id) =>
          notify({
            userId: id,
            type: "message",
            title: chatName ?? "New message",
            body: previewText,
            imageUrl: message.sender?.avatarUrl ?? null,
            data: { chatId: event.params.chatId },
          }),
        ),
    );
  },
);

// ---------------------------------------------------------------------------
// Event lifecycle
// ---------------------------------------------------------------------------

export const onEventUpdated = onDocumentUpdated(
  "events/{eventId}",
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;

    // Cancellation fan-out
    if (before.status !== "cancelled" && after.status === "cancelled") {
      const members = await db
        .collection("eventMembers")
        .where("eventId", "==", event.params.eventId)
        .get();
      await Promise.all(
        members.docs
          .map((d) => d.data())
          .filter((m) => m.userId !== after.hostId)
          .map((m) =>
            notify({
              userId: m.userId,
              type: "eventCancelled",
              title: "Event cancelled",
              body: `${after.title} was cancelled by the host.`,
              imageUrl: after.coverUrl,
              data: { eventId: event.params.eventId },
            }),
          ),
      );
    }

    // Live transition fan-out
    if (before.status !== "live" && after.status === "live") {
      const members = await db
        .collection("eventMembers")
        .where("eventId", "==", event.params.eventId)
        .get();
      await Promise.all(
        members.docs
          .map((d) => d.data())
          .map((m) =>
            notify({
              userId: m.userId,
              type: "eventLive",
              title: `${after.title} is live 🎉`,
              body: "Doors are open. See who's already there.",
              imageUrl: after.coverUrl,
              data: { eventId: event.params.eventId },
            }),
          ),
      );
    }
  },
);

/**
 * Every 5 minutes: flip upcoming→live and live→ended based on time, and
 * send "starting soon" reminders inside the 1h window.
 */
export const eventStateTick = onSchedule("every 5 minutes", async () => {
  const now = Timestamp.now();
  const inOneHour = Timestamp.fromMillis(now.toMillis() + 3600_000);

  // upcoming events whose start time passed -> live
  const toLive = await db
    .collection("events")
    .where("status", "==", "upcoming")
    .where("startsAt", "<=", now)
    .limit(200)
    .get();
  for (const doc of toLive.docs) {
    await doc.ref.update({ status: "live" });
  }

  // live events whose end time passed -> ended
  const toEnd = await db
    .collection("events")
    .where("status", "==", "live")
    .where("endsAt", "<=", now)
    .limit(200)
    .get();
  for (const doc of toEnd.docs) {
    await doc.ref.update({ status: "ended" });
  }

  // reminders: events starting within the hour, not yet reminded
  const soon = await db
    .collection("events")
    .where("status", "==", "upcoming")
    .where("startsAt", ">", now)
    .where("startsAt", "<=", inOneHour)
    .limit(100)
    .get();
  for (const doc of soon.docs) {
    const e = doc.data();
    if (e.reminderSent) continue;
    await doc.ref.update({ reminderSent: true });
    const members = await db
      .collection("eventMembers")
      .where("eventId", "==", doc.id)
      .get();
    await Promise.all(
      members.docs.map((m) =>
        notify({
          userId: m.data().userId,
          type: "eventReminder",
          title: `${e.title} starts soon ⏰`,
          body: "Doors open within the hour. Time to get ready!",
          imageUrl: e.coverUrl,
          data: { eventId: doc.id },
        }),
      ),
    );
  }

  logger.info(
    `state tick: ${toLive.size} live, ${toEnd.size} ended, ${soon.size} reminded`,
  );
});

/** Purge expired stories hourly (Storage files are kept 7 days for albums). */
export const purgeExpiredStories = onSchedule("every 60 minutes", async () => {
  const now = Timestamp.now();
  const expired = await db
    .collection("stories")
    .where("expiresAt", "<=", now)
    .limit(300)
    .get();
  const batch = db.batch();
  expired.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  logger.info(`purged ${expired.size} expired stories`);
});

// ---------------------------------------------------------------------------
// Media & social fan-out
// ---------------------------------------------------------------------------

export const onMediaCreated = onDocumentCreated(
  "media/{mediaId}",
  async (event) => {
    const media = event.data?.data();
    if (!media) return;
    await db
      .doc(`events/${media.eventId}`)
      .update({ "counts.media": FieldValue.increment(1) });
    // Thumbnail/compression pipeline hook: an extension or a dedicated
    // function with sharp/ffmpeg fills `thumbUrl` here in production.
  },
);

export const onMediaLiked = onDocumentUpdated(
  "media/{mediaId}",
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;
    const beforeLikes: string[] = before.likedBy ?? [];
    const afterLikes: string[] = after.likedBy ?? [];
    const newLikers = afterLikes.filter((id) => !beforeLikes.includes(id));
    // keep the counter honest regardless of client writes
    if (after.likeCount !== afterLikes.length) {
      await event.data!.after.ref.update({ likeCount: afterLikes.length });
    }
    for (const likerId of newLikers) {
      if (likerId === after.ownerId) continue;
      const liker = await db.doc(`users/${likerId}`).get();
      await notify({
        userId: after.ownerId,
        type: "mediaLike",
        title: `${liker.data()?.displayName ?? "Someone"} liked your ${after.kind}`,
        body: after.caption ?? "Your event memory is getting love.",
        imageUrl: after.thumbUrl,
        data: { mediaId: event.params.mediaId, eventId: after.eventId },
      });
    }
  },
);

export const onFriendRequestCreated = onDocumentCreated(
  "friends/{friendshipId}",
  async (event) => {
    const f = event.data?.data();
    if (!f || f.status !== "pending") return;
    const toId = (f.userIds as string[]).find((id) => id !== f.requestedBy);
    if (!toId) return;
    const from = f.users?.[f.requestedBy];
    await notify({
      userId: toId,
      type: "friendRequest",
      title: "Friend request",
      body: `${from?.displayName ?? "Someone"} wants to be friends.`,
      imageUrl: from?.avatarUrl ?? null,
      data: { userId: f.requestedBy },
    });
  },
);

export const onFriendAccepted = onDocumentUpdated(
  "friends/{friendshipId}",
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;
    if (before.status !== "pending" || after.status !== "accepted") return;
    const accepterId = (after.userIds as string[]).find(
      (id) => id !== after.requestedBy,
    );
    const accepter = accepterId ? after.users?.[accepterId] : null;
    await db.doc(`friends/${event.params.friendshipId}`).update({
      acceptedAt: FieldValue.serverTimestamp(),
    });
    await notify({
      userId: after.requestedBy,
      type: "friendAccepted",
      title: "Friend request accepted",
      body: `You and ${accepter?.displayName ?? "your new friend"} are now friends.`,
      imageUrl: accepter?.avatarUrl ?? null,
      data: { userId: accepterId ?? "" },
    });
  },
);

// ---------------------------------------------------------------------------
// Announcements fan-out
// ---------------------------------------------------------------------------

export const onAnnouncementCreated = onDocumentCreated(
  "events/{eventId}/announcements/{announcementId}",
  async (event) => {
    const a = event.data?.data();
    if (!a) return;
    const eventSnap = await db.doc(`events/${event.params.eventId}`).get();
    const e = eventSnap.data();
    if (!e) return;
    const members = await db
      .collection("eventMembers")
      .where("eventId", "==", event.params.eventId)
      .get();
    await Promise.all(
      members.docs
        .map((d) => d.data())
        .filter((m) => m.userId !== a.hostId)
        .map((m) =>
          notify({
            userId: m.userId,
            type: "announcement",
            title: `📢 ${e.title}`,
            body: a.text,
            imageUrl: e.coverUrl,
            data: { eventId: event.params.eventId },
          }),
        ),
    );
  },
);
