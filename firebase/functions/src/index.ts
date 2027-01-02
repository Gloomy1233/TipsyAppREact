/**
 * Tipsy Cloud Functions: the triggers. What they do is in the files next to this one.
 *
 * Everything a client can't be trusted with happens here: letting guests in,
 * counters, notifications, codes, chat previews, starting and ending parties,
 * and cleaning up.
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, type DocumentData } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import {
  onDocumentCreated,
  onDocumentDeleted,
  onDocumentUpdated,
  onDocumentWritten,
} from "firebase-functions/v2/firestore";
import { HttpsError, onCall, type CallableOptions } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger, setGlobalOptions } from "firebase-functions/v2";
import { blockedBetween, notify, Refused, type Push } from "./core";
import * as guests from "./guests";
import * as invites from "./invites";
import {
  commentWritten,
  addressChanged,
  eventChanged,
  hostedAgain,
  filesOfMedia,
  filesOfStory,
  memberChanged,
  messageCreated,
  recountHosted,
  recountMedia,
  refreshGuestPreview,
  refreshSearch,
  requestChanged,
  tick,
  userChanged,
} from "./logic";
import { meet as meetSomebody } from "./meet";
import { doorAlerted, keyChanged, ringChanged, signalled } from "./night";
import { expoPush } from "./pings";
import * as reviews from "./reviews";
import { blockChanged, deleteAccount as removePerson, partyCreated, reportCreated, tooManyFriendRequests } from "./safety";

// A bug or an attack can't run up the bill without end.
setGlobalOptions({ maxInstances: 10 });

initializeApp();
const db = getFirestore();

/** On the emulator nobody's phone may ring. */
const push: Push =
  process.env.FUNCTIONS_EMULATOR === "true"
    ? async ({ userId, title }) => logger.info(`ping for ${userId}: ${title}`)
    : expoPush(db, (error) => logger.error("a ping failed", error));

const deleteFiles = (paths: string[]) =>
  Promise.all(
    paths.map((path) => getStorage().bucket().file(path).delete({ ignoreNotFound: true })),
  );

// -- what the app asks for ------------------------------------------------------

type Data = Record<string, unknown>;

/** A function the app calls. `Refused` becomes an error the app has words for. */
const asked = <T>(work: (userId: string, data: Data) => Promise<T>, options: CallableOptions = {}) =>
  onCall<Data>(options, async ({ auth, data }) => {
    if (!auth) throw new HttpsError("unauthenticated", "sign-in");
    try {
      return await work(auth.uid, data ?? {});
    } catch (e) {
      if (e instanceof Refused) throw new HttpsError(e.code, e.reason, { reason: e.reason, left: e.left });
      throw e;
    }
  });

export const decideRequest = asked((me, { requestId, decision, withJob }) =>
  guests.decide(db, me, requestId as string, decision as "approved", { withJob: withJob === true }),
);
export const giveJob = asked((me, { requestId, give }) => guests.giveJob(db, me, requestId as string, give === true));
export const leaveParty = asked((me, { eventId }) => guests.leaveParty(db, me, eventId as string));

export const createInvite = asked((me, data) => invites.createInvite(db, me, data));
export const lookUpInvite = asked((me, { code }) => invites.lookUpInvite(db, me, code));
export const takeKey = asked((me, { code }) => invites.takeKey(db, me, code));
export const setPlusOne = asked((me, data) => invites.setPlusOne(db, me, data));

export const meet = asked((me, data) => meetSomebody(db, me, data));
export const reviewParty = asked((me, data) => reviews.reviewParty(db, me, data));

/** Takes a while for someone who was at many parties. */
export const deleteAccount = asked(
  (me) =>
    removePerson(
      db,
      {
        deleteFolder: (prefix) => getStorage().bucket().deleteFiles({ prefix, force: true }),
        deleteFiles: async (paths) => void (await deleteFiles(paths)),
        deleteLogin: async (userId) => {
          try {
            await getAuth().deleteUser(userId);
          } catch (e) {
            if ((e as { code?: string }).code !== "auth/user-not-found") throw e;
          }
        },
      },
      me,
    ),
  { timeoutSeconds: 540, memory: "512MiB" },
);

// -- requests and guests ------------------------------------------------------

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

export const onKeyWritten = onDocumentWritten("events/{eventId}/keys/{userId}", ({ data, params }) =>
  keyChanged(db, push, params.eventId, params.userId, data?.before.data(), data?.after.data()),
);

// -- the night ----------------------------------------------------------------

export const onRingWritten = onDocumentWritten("events/{eventId}/rings/{userId}", ({ data, params }) =>
  ringChanged(db, push, params.eventId, params.userId, data?.before.data(), data?.after.data()),
);

export const onDoorAlert = onDocumentCreated("events/{eventId}/doorAlerts/{userId}", async ({ data, params }) => {
  const alert = data?.data();
  if (alert) await doorAlerted(db, push, params.eventId, params.userId, alert);
});

export const onSignalWritten = onDocumentWritten("neighbourNotes/{token}/signals/{slot}", ({ data, params }) =>
  signalled(db, push, params.token, params.slot, data?.after.data()),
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
  if (await partyCreated(db, event.params.eventId, e)) return;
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
    if (await blockedBetween(db, likerId, after.ownerId)) continue;
    const liker = (await db.doc(`users/${likerId}`).get()).data();
    await notify(db, push, {
      // Once per person and photo, however often they tap.
      key: `like_${mediaId}_${likerId}`,
      userId: after.ownerId,
      type: "mediaLike",
      title: `${liker?.displayName ?? "Someone"} liked your ${after.kind}`,
      body: after.caption ?? "Your photo is getting love.",
      imageUrl: after.thumbUrl,
      data: { mediaId, eventId: after.eventId, byId: likerId },
    });
  }
});

export const onCommentWritten = onDocumentWritten("media/{mediaId}/comments/{commentId}", (event) =>
  commentWritten(db, push, event.params.mediaId, event.params.commentId, event.data?.before.data(), event.data?.after.data()),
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

export const onUserCreated = onDocumentCreated("users/{userId}", async (event) => {
  const user = event.data?.data();
  if (user) await refreshSearch(db, event.params.userId, user);
});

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
  if (await tooManyFriendRequests(db, f.requestedBy)) {
    await event.data?.ref.delete();
    return;
  }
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

export const onBlockWritten = onDocumentWritten("blocks/{blockId}", ({ data }) =>
  blockChanged(db, data?.before.data(), data?.after.data()),
);

export const onReportCreated = onDocumentCreated("reports/{reportId}", async (event) => {
  const report = event.data?.data();
  if (report) await reportCreated(db, event.params.reportId, report);
});
