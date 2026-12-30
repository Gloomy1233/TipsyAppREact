/**
 * Tipsy Cloud Functions: the triggers. What they do is in ./logic.
 *
 * Everything a client can't be trusted with happens here: letting guests in,
 * counters, notifications, chat previews, starting and ending parties, and
 * cleaning up files.
 */
import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp, type DocumentData } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { getStorage } from "firebase-admin/storage";
import {
  onDocumentCreated,
  onDocumentDeleted,
  onDocumentUpdated,
  onDocumentWritten,
} from "firebase-functions/v2/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions";
import {
  addressChanged,
  decide,
  eventChanged,
  hostedAgain,
  filesOfMedia,
  filesOfStory,
  memberChanged,
  messageCreated,
  notify,
  recountComments,
  recountHosted,
  recountMedia,
  Refused,
  refreshGuestPreview,
  requestChanged,
  tick,
  userChanged,
  wanted,
  type Push,
} from "./logic";

initializeApp();
const db = getFirestore();

/** Tokens live in the owner-only `users/{id}/private/push`, never on the profile. */
const push: Push = async ({ userId, type, title, body, data }) => {
  const [user, device] = await db.getAll(
    db.doc(`users/${userId}`),
    db.doc(`users/${userId}/private/push`),
  );
  const settings = user.data()?.settings;
  if (!settings?.pushEnabled || !wanted(type, settings.quiet)) return;
  const tokens: string[] = device.data()?.tokens ?? [];
  if (tokens.length === 0) return;

  const res = await getMessaging().sendEachForMulticast({
    tokens,
    notification: { title, body },
    data: data ?? {},
    android: { priority: "high" },
    apns: { payload: { aps: { sound: "default", badge: 1 } } },
  });
  const dead = tokens.filter((_, i) =>
    [
      "messaging/registration-token-not-registered",
      "messaging/invalid-registration-token",
    ].includes(res.responses[i].error?.code ?? ""),
  );
  if (dead.length > 0) await device.ref.update({ tokens: FieldValue.arrayRemove(...dead) });
};

const deleteFiles = (paths: string[]) =>
  Promise.all(
    paths.map((path) => getStorage().bucket().file(path).delete({ ignoreNotFound: true })),
  );

// -- requests and guests ------------------------------------------------------

export const decideRequest = onCall(async ({ auth, data }) => {
  if (!auth) throw new HttpsError("unauthenticated", "sign-in");
  try {
    await decide(db, auth.uid, String(data?.requestId ?? ""), data?.decision);
  } catch (e) {
    if (e instanceof Refused) throw new HttpsError(e.code, e.reason, { reason: e.reason, left: e.left });
    throw e;
  }
});

export const onRequestWritten = onDocumentWritten("eventRequests/{requestId}", (event) =>
  requestChanged(
    db,
    push,
    event.params.requestId,
    event.data?.before.data(),
    event.data?.after.data(),
    event.id,
  ),
);

export const onMemberWritten = onDocumentWritten("eventMembers/{memberId}", (event) =>
  memberChanged(db, event.data?.before.data(), event.data?.after.data()),
);

// -- chat ------------------------------------------------------------------------

export const onMessageCreated = onDocumentCreated("chats/{chatId}/messages/{messageId}", async (event) => {
  const message = event.data?.data();
  if (message) await messageCreated(db, push, event.params.chatId, event.params.messageId, message);
});

// -- events ----------------------------------------------------------------------

export const onEventCreated = onDocumentCreated("events/{eventId}", async (event) => {
  const e = event.data?.data();
  if (!e) return;
  await recountHosted(db, e.hostId);
  await refreshGuestPreview(db, event.params.eventId);
  await hostedAgain(db, push, event.params.eventId, e);
});

export const onEventUpdated = onDocumentUpdated("events/{eventId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (before && after) await eventChanged(db, push, event.params.eventId, before, after);
});

export const onAddressUpdated = onDocumentUpdated("events/{eventId}/private/location", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (before && after) await addressChanged(db, push, event.params.eventId, before, after, event.id);
});

export const eventStateTick = onSchedule("every 5 minutes", async () => {
  logger.info("state tick", await tick(db, push));
});

export const onAnnouncementCreated = onDocumentCreated(
  "events/{eventId}/announcements/{announcementId}",
  async (event) => {
    const { eventId, announcementId } = event.params;
    const a = event.data?.data();
    const e = (await db.doc(`events/${eventId}`).get()).data();
    if (!a || !e) return;
    const members = await db.collection("eventMembers").where("eventId", "==", eventId).get();
    await Promise.all(
      members.docs
        .map((d) => d.data().userId as string)
        .filter((userId) => userId !== a.hostId)
        .map((userId) =>
          notify(db, push, {
            key: `announcement_${announcementId}_${userId}`,
            userId,
            type: "announcement",
            title: `📢 ${e.title}`,
            body: a.text,
            imageUrl: e.coverUrl,
            data: { eventId },
          }),
        ),
    );
  },
);

// -- photos and stories ------------------------------------------------------------

export const onMediaCreated = onDocumentCreated("media/{mediaId}", async (event) => {
  const media = event.data?.data();
  if (media) await recountMedia(db, media.eventId);
});

export const onMediaDeleted = onDocumentDeleted("media/{mediaId}", async (event) => {
  const media = event.data?.data();
  if (!media) return;
  await deleteFiles(filesOfMedia(event.params.mediaId, media));
  await db.recursiveDelete(db.collection(`media/${event.params.mediaId}/comments`));
  await recountMedia(db, media.eventId);
});

export const onMediaLiked = onDocumentUpdated("media/{mediaId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;
  const { mediaId } = event.params;
  const likers = (after.likedBy as string[]).filter(
    (id) => !(before.likedBy as string[]).includes(id) && id !== after.ownerId,
  );
  for (const likerId of likers) {
    const liker = (await db.doc(`users/${likerId}`).get()).data();
    await notify(db, push, {
      // Once per person and photo, however often they tap.
      key: `like_${mediaId}_${likerId}`,
      userId: after.ownerId,
      type: "mediaLike",
      title: `${liker?.displayName ?? "Someone"} liked your ${after.kind}`,
      body: after.caption ?? "Your photo is getting love.",
      imageUrl: after.thumbUrl,
      data: { mediaId, eventId: after.eventId },
    });
  }
});

export const onCommentWritten = onDocumentWritten("media/{mediaId}/comments/{commentId}", (event) =>
  recountComments(db, event.params.mediaId),
);

export const onStoryDeleted = onDocumentDeleted("stories/{storyId}", async (event) => {
  const story = event.data?.data();
  if (story) await deleteFiles(filesOfStory(event.params.storyId, story));
});

/** Every hour. `onStoryDeleted` removes the files. */
export const purgeExpiredStories = onSchedule("every 60 minutes", async () => {
  const expired = await db.collection("stories").where("expiresAt", "<=", Timestamp.now()).limit(300).get();
  const batch = db.batch();
  expired.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  logger.info(`purged ${expired.size} expired stories`);
});

// -- people -----------------------------------------------------------------------

export const onUserUpdated = onDocumentUpdated("users/{userId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (before && after) await userChanged(db, event.params.userId, before, after);
});

const otherOf = (friendship: DocumentData) =>
  (friendship.userIds as string[]).find((id) => id !== friendship.requestedBy) ?? "";

export const onFriendRequestCreated = onDocumentCreated("friends/{friendshipId}", async (event) => {
  const f = event.data?.data();
  if (!f || f.status !== "pending" || !otherOf(f)) return;
  const from = f.users?.[f.requestedBy];
  await notify(db, push, {
    // Asking, cancelling and asking again tells them once.
    key: `friend_${f.requestedBy}_${otherOf(f)}`,
    userId: otherOf(f),
    type: "friendRequest",
    title: `${from?.displayName ?? "Someone"} wants to be friends`,
    body: "Say yes or no, here or in Friends.",
    imageUrl: from?.avatarUrl ?? null,
    data: { userId: f.requestedBy },
  });
});

export const onFriendAccepted = onDocumentUpdated("friends/{friendshipId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (before?.status !== "pending" || after?.status !== "accepted") return;
  const accepter = after.users?.[otherOf(after)];
  await notify(db, push, {
    key: `${event.id}_accepted`,
    userId: after.requestedBy,
    type: "friendAccepted",
    title: `${accepter?.displayName ?? "Your new friend"} said yes`,
    body: "You are friends now.",
    imageUrl: accepter?.avatarUrl ?? null,
    data: { userId: otherOf(after) },
  });
});
