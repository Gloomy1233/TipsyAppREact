/**
 * Firebase implementation of the TipsyApi contract.
 *
 * Firestore layout (see firebase/firestore.rules for the matching security):
 *   users/{userId}
 *   users/{userId}/private/account      <- birth date, owner only
 *   handles/{handle}              <- public uniqueness index for signup
 *   events/{eventId}
 *   events/{eventId}/private/location   <- exact address, gated by rules
 *   events/{eventId}/private/details    <- a private party's description, for guests
 *   eventRequests/{eventId_userId}
 *   eventMembers/{eventId_userId}
 *   chats/{chatId}
 *   chats/{chatId}/messages/{messageId}
 *   media/{mediaId}
 *   media/{mediaId}/comments/{commentId}
 *   stories/{storyId}
 *   friends/{lowId_highId}
 *   notifications/{notificationId}
 *   events/{eventId}/announcements/{id}
 *   events/{eventId}/polls/{id}
 *   events/{eventId}/reactions/{id}
 *   reports/{reportId}
 *
 * Offline, slow connections and error messages: ./guard, wrapped around all this.
 */
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from "firebase/auth";
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  getDocsFromServer,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
  type DocumentReference,
  type FirestoreError,
  type Query,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import type { TipsyEvent, UserProfile } from "@/types/models";
import { ageOn } from "@/utils/age";
import { byStart } from "@/utils/eventFilters";
import { approximateLocation, boundingBox, circleStillFits, distanceKm } from "@/utils/geo";
import { isRemoteMediaUrl } from "@/utils/mediaUrl";
import { AppError, reportError } from "../errors";
import { getDb, getFbFunctions, getFirebaseAuth } from "../firebase/app";
import { firstAnswer } from "../firebase/firstAnswer";
import { toAppError } from "../firebase/errors";
import { AVATAR_PX, THUMB_PX, uploadFile, uploadPhoto } from "../firebase/upload";
import { secureRandom } from "../random";
import { videoStill } from "../videoStill";
import { assertCanAsk } from "./checks";
import type { CreateEventInput, OnError, SignUpInput, TipsyApi } from "./types";
import {
  accountModel,
  announcementModel,
  chatModel,
  commentModel,
  eventModel,
  friendshipModel,
  mediaModel,
  memberModel,
  messageModel,
  notificationModel,
  pollModel,
  privateDetailsModel,
  privateLocationModel,
  reactionModel,
  readDoc,
  readDocs,
  requestModel,
  storyModel,
  userModel,
  type Model,
} from "../firebase/converters";
import { copy } from "@/copy";

// ---------------------------------------------------------------------------
// Reading. Every document goes through its model in ../firebase/converters.
// ---------------------------------------------------------------------------

const chunk = <T>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

const onListenError = (what: string, onError?: OnError) => (error: FirestoreError) => {
  reportError(error, `listener ${what}`);
  onError?.(toAppError(error));
};

const watchDoc = <T>(
  ref: DocumentReference,
  model: Model<T>,
  cb: (value: T | null) => void,
  onError?: OnError,
) => {
  const sure = firstAnswer();
  return onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snap) => {
      if (sure(snap, !snap.exists())) cb(readDoc(model, snap));
    },
    onListenError(ref.path, onError),
  );
};

const watchList = <T>(
  what: string,
  target: Query,
  model: Model<T>,
  cb: (rows: T[]) => void,
  onError?: OnError,
  everyChange = false,
) => {
  const sure = firstAnswer();
  let shown = false;
  return onSnapshot(
    target,
    { includeMetadataChanges: true },
    (snap) => {
      if (!sure(snap, snap.empty)) return;
      // Only the origin changed, not the rows. Chats want that too: see "Sending".
      if (shown && !everyChange && snap.docChanges().length === 0) return;
      shown = true;
      cb(readDocs(model, snap));
    },
    onListenError(what, onError),
  );
};

/** Lists from the server only: without a signal it fails, instead of answering "nothing here". */
const readList = async <T>(target: Query, model: Model<T>): Promise<T[]> =>
  readDocs(model, await getDocsFromServer(target));

const getUser = async (userId: string) =>
  readDoc(userModel, await getDoc(doc(getDb(), "users", userId)));

const requireUser = async (userId: string, message: string): Promise<UserProfile> => {
  const user = await getUser(userId);
  if (!user) throw new AppError(message);
  return user;
};

/** The signed-in person. Their profile is always being listened to, so it is on the phone. */
const requireMe = async (userId: string): Promise<UserProfile> => {
  const cached = await getDocFromCache(doc(getDb(), "users", userId)).catch(() => null);
  const me = cached && readDoc(userModel, cached);
  return me ?? requireUser(userId, "Your profile is missing. Sign out and back in.");
};

/** Copies that travel with what someone does. The rules compare them with the profile. */
const face = (u: UserProfile) => ({ displayName: u.displayName, avatarUrl: u.avatarUrl });
const person = (u: UserProfile) => ({ ...face(u), handle: u.handle });

const privateDoc = (eventId: string, name: "location" | "details") =>
  doc(getDb(), "events", eventId, "private", name);

/** A private document of a party, or null when this person may not read it. */
async function readPrivate<T>(eventId: string, name: "location" | "details", model: Model<T>) {
  const read = async () => readDoc(model, await getDoc(privateDoc(eventId, name)));
  try {
    return await read();
  } catch (e) {
    if ((e as FirestoreError).code === "permission-denied") return null;
    // A hiccup, not an answer: once more, or the address would seem to be gone.
    await new Promise((r) => setTimeout(r, 1500));
    return read().catch((again) => {
      reportError(again, `reading ${name} of ${eventId}`);
      return null;
    });
  }
}

/** Adds what only guests may read: the exact address, and a private party's details. */
async function withPrivate(event: TipsyEvent): Promise<TipsyEvent> {
  const [place, details] = await Promise.all([
    readPrivate(event.id, "location", privateLocationModel),
    event.visibility === "private" ? readPrivate(event.id, "details", privateDetailsModel) : null,
  ]);
  return {
    ...event,
    ...details,
    detailsHidden: event.visibility === "private" && !details && !event.description,
    location: {
      ...event.location,
      exact: place?.exact ?? null,
      address: place?.address ?? null,
      postalCode: place?.postalCode ?? null,
    },
  };
}

type Details = Pick<TipsyEvent, "description" | "rules" | "playlistUrl" | "dressCode">;
const NO_DETAILS: Details = { description: "", rules: [], playlistUrl: null, dressCode: null };

/** A private party shows its details to guests only, so they don't go on the public document. */
const splitDetails = (e: Details & Pick<TipsyEvent, "visibility">) => {
  const details: Details = {
    description: e.description,
    rules: e.rules,
    playlistUrl: e.playlistUrl,
    dressCode: e.dressCode,
  };
  return e.visibility === "private"
    ? { shown: NO_DETAILS, hidden: details }
    : { shown: details, hidden: null };
};

/** Never a file on this phone: nobody else could see it. */
const uploadCover = async (coverUrl: string | null, hostId: string, eventId: string) =>
  coverUrl && !isRemoteMediaUrl(coverUrl)
    ? uploadPhoto({
        uri: coverUrl,
        path: `eventCovers/${hostId}/${eventId}_${Date.now()}.jpg`,
        ownerId: hostId,
      })
    : coverUrl;

const uploadCoverVideo = async (videoUrl: string | null, hostId: string, eventId: string) =>
  videoUrl && !isRemoteMediaUrl(videoUrl)
    ? uploadFile({
        uri: videoUrl,
        path: `eventCovers/${hostId}/${eventId}_${Date.now()}.mp4`,
        ownerId: hostId,
        kind: "video",
      })
    : videoUrl;

/** Drops keys without a value. Firestore refuses the whole write for one `undefined`. */
const defined = (values: object) =>
  Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined));

const PAGE = 100;
/** Enough for a region. Beyond that, search needs an index of its own (step 10). */
const MAX_SCAN = 500;

// ---------------------------------------------------------------------------

const notHereYet = () => new AppError(copy.errors.thisIsntPossibleYet);

export const firebaseApi: TipsyApi = {
  // -- auth -------------------------------------------------------------------
  onAuthChanged(cb) {
    return onAuthStateChanged(getFirebaseAuth(), (user) => cb(user?.uid ?? null));
  },

  async signIn(email, password) {
    const cred = await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
    return cred.user.uid;
  },

  async signUp(input: SignUpInput) {
    if (!(await firebaseApi.isHandleAvailable(input.handle))) {
      throw new AppError(copy.errors.thatHandleIsTaken);
    }
    const { user } = await createUserWithEmailAndPassword(
      getFirebaseAuth(),
      input.email,
      input.password,
    );
    try {
      await firebaseApi.createProfile(user.uid, input);
    } catch (e) {
      // The account exists. The app sees that the profile is missing and asks to finish it.
      reportError(e, "creating the profile");
    }
    return user.uid;
  },

  async createProfile(userId, input) {
    const db = getDb();
    const handle = input.handle.toLowerCase();
    if (!(await firebaseApi.isHandleAvailable(handle))) {
      throw new AppError(copy.errors.thatHandleIsTaken);
    }
    const batch = writeBatch(db);
    batch.set(doc(db, "handles", handle), { userId, createdAt: serverTimestamp() });
    batch.set(doc(db, "users", userId), {
      handle,
      displayName: input.displayName,
      bio: "",
      avatarUrl: null,
      coverUrl: null,
      role: input.role,
      age: input.birthDate === null ? null : ageOn(input.birthDate),
      interests: input.interests,
      socialLinks: {},
      isVerified: false,
      stats: { hosted: 0, attended: 0, followers: 0, following: 0, rating: 0, ratingCount: 0 },
      settings: { discoverable: true, allowFriendRequests: true, pushEnabled: true, quiet: [] },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (input.birthDate !== null) {
      batch.set(doc(db, "users", userId, "private", "account"), {
        birthDate: Timestamp.fromMillis(input.birthDate),
      });
    }
    await batch.commit();
  },

  async signOut() {
    await fbSignOut(getFirebaseAuth());
  },

  async sendPasswordReset(email) {
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email);
    } catch (e) {
      // Saying so would tell anyone who has an account here.
      if ((e as { code?: string }).code !== "auth/user-not-found") throw e;
    }
  },

  async signInAsDemo() {
    throw new AppError(copy.errors.theDemoIsntAvailable);
  },

  // -- users -------------------------------------------------------------------
  async getProfile(userId) {
    return getUser(userId);
  },

  subscribeProfile(userId, cb, onError) {
    return watchDoc(doc(getDb(), "users", userId), userModel, cb, onError);
  },

  async updateProfile(userId, patch) {
    const upload = async (url: string | null | undefined, name: string, maxPx?: number) =>
      url && !isRemoteMediaUrl(url)
        ? uploadPhoto({
            uri: url,
            path: `users/${userId}/${name}_${Date.now()}.jpg`,
            ownerId: userId,
            maxPx,
          })
        : url;
    const [avatarUrl, coverUrl] = await Promise.all([
      upload(patch.avatarUrl, "avatar", AVATAR_PX),
      upload(patch.coverUrl, "cover"),
    ]);
    await updateDoc(doc(getDb(), "users", userId), {
      ...defined({
        ...patch,
        avatarUrl,
        coverUrl,
        socialLinks: patch.socialLinks && defined(patch.socialLinks),
      }),
      updatedAt: serverTimestamp(),
    });
  },

  async getBirthDate(userId) {
    const account = await getDoc(doc(getDb(), "users", userId, "private", "account"));
    return readDoc(accountModel, account)?.birthDate ?? null;
  },

  async setBirthDate(userId, birthDate) {
    const db = getDb();
    const batch = writeBatch(db);
    batch.set(doc(db, "users", userId, "private", "account"), {
      birthDate: Timestamp.fromMillis(birthDate),
    });
    batch.update(doc(db, "users", userId), {
      age: ageOn(birthDate),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  },

  async searchUsers(queryText) {
    const q = queryText.trim().toLowerCase().replace(/^@/, "");
    if (!q) return [];
    // By the start of the handle. Searching names needs a search index (step 10).
    return readList(
      query(
        collection(getDb(), "users"),
        where("settings.discoverable", "==", true),
        where("handle", ">=", q),
        where("handle", "<=", `${q}\uf8ff`),
        limit(20),
      ),
      userModel,
    );
  },

  async isHandleAvailable(handle) {
    return !(await getDoc(doc(getDb(), "handles", handle.toLowerCase()))).exists();
  },

  // -- events ------------------------------------------------------------------
  async listDiscoveryEvents(center, maxDistanceKm) {
    const box = center && maxDistanceKm > 0 ? boundingBox(center, maxDistanceKm) : null;
    const target = query(
      collection(getDb(), "events"),
      where("status", "in", ["upcoming", "live"]),
      where("visibility", "in", ["public", "private"]),
      where("endsAt", ">", Timestamp.now()),
      ...(box
        ? [
            where("location.approx.latitude", ">=", box.minLat),
            where("location.approx.latitude", "<=", box.maxLat),
          ]
        : []),
      orderBy("endsAt", "asc"),
      limit(PAGE),
    );
    const found: TipsyEvent[] = [];
    let last: QueryDocumentSnapshot | undefined;
    for (let read = 0; read < MAX_SCAN; read += PAGE) {
      const page = await getDocsFromServer(last ? query(target, startAfter(last)) : target);
      found.push(...readDocs(eventModel, page));
      if (page.size < PAGE) break;
      last = page.docs[page.size - 1];
    }
    return found
      .filter((e) => !box || distanceKm(center!, e.location.approx) <= maxDistanceKm)
      .sort(byStart);
  },

  async getEvent(eventId) {
    const event = readDoc(eventModel, await getDoc(doc(getDb(), "events", eventId)));
    return event && withPrivate(event);
  },

  subscribeEvent(eventId, cb, onError) {
    // Two changes in a row: the slower answer to the first must not win.
    let latest = 0;
    const stop = watchDoc(
      doc(getDb(), "events", eventId),
      eventModel,
      async (event) => {
        const mine = ++latest;
        const full = event && (await withPrivate(event));
        if (mine === latest) cb(full);
      },
      onError,
    );
    return () => {
      latest = -1;
      stop();
    };
  },

  async createEvent(hostId, input: CreateEventInput) {
    const db = getDb();
    const host = await requireMe(hostId);
    const eventRef = doc(collection(db, "events"));
    const [coverUrl, coverVideoUrl] = await Promise.all([
      uploadCover(input.coverUrl, hostId, eventRef.id),
      uploadCoverVideo(input.coverVideoUrl, hostId, eventRef.id),
    ]);
    const { previous } = input;
    const { shown, hidden } = splitDetails(input);

    const batch = writeBatch(db);
    batch.set(eventRef, {
      hostId,
      host: { ...person(host), isVerified: host.isVerified, rating: host.stats.rating },
      title: input.title,
      category: input.category,
      coverUrl,
      coverVideoUrl,
      gallery: [],
      startsAt: Timestamp.fromMillis(input.startsAt),
      endsAt: Timestamp.fromMillis(input.endsAt),
      timezone: input.timezone,
      capacity: input.capacity,
      counts: { approved: 1, pending: 0, interested: 0, media: 0 },
      minAge: input.minAge,
      maxAge: null,
      amenities: input.amenities,
      music: input.music,
      entry: input.entry,
      visibility: input.visibility,
      status: "upcoming",
      location: {
        approx: approximateLocation(input.exactLocation, input.areaLabel, secureRandom),
        city: input.city,
        hiddenUntilApproved: input.hiddenUntilApproved,
      },
      coHostIds: [],
      tags: input.tags,
      isFeatured: false,
      previous: previous && { ...previous, startsAt: Timestamp.fromMillis(previous.startsAt) },
      albumOpenTo: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...shown,
    });
    batch.set(privateDoc(eventRef.id, "location"), {
      exact: input.exactLocation,
      address: input.address,
      postalCode: input.postalCode || null,
    });
    if (hidden) batch.set(privateDoc(eventRef.id, "details"), hidden);
    batch.set(doc(db, "eventMembers", `${eventRef.id}_${hostId}`), {
      eventId: eventRef.id,
      userId: hostId,
      role: "host",
      user: person(host),
      checkedInAt: null,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, "chats", `event_${eventRef.id}`), {
      type: "event",
      eventId: eventRef.id,
      name: input.title,
      photoUrl: coverUrl,
      participantIds: [hostId],
      participants: { [hostId]: face(host) },
      lastMessage: null,
      unread: {},
      readAt: {},
      typing: {},
      mutedBy: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return eventRef.id;
  },

  async updateEvent(eventId, patch) {
    const event = await firebaseApi.getEvent(eventId);
    if (!event) throw new AppError(copy.errors.thisPartyIsntAvailable);
    const {
      exactLocation,
      address,
      postalCode,
      areaLabel,
      city,
      hiddenUntilApproved,
      startsAt,
      endsAt,
      coverUrl,
      coverVideoUrl,
      description,
      rules,
      playlistUrl,
      dressCode,
      ...rest
    } = patch;
    const { location } = event;
    const batch = writeBatch(getDb());
    const update: Record<string, unknown> = {
      ...defined({
        ...rest,
        startsAt: startsAt && Timestamp.fromMillis(startsAt),
        endsAt: endsAt && Timestamp.fromMillis(endsAt),
        coverUrl: coverUrl && (await uploadCover(coverUrl, event.hostId, eventId)),
        coverVideoUrl: coverVideoUrl && (await uploadCoverVideo(coverVideoUrl, event.hostId, eventId)),
        "location.city": city || undefined,
        "location.hiddenUntilApproved": hiddenUntilApproved,
      }),
      updatedAt: serverTimestamp(),
    };

    const details = { description, rules, playlistUrl, dressCode };
    if (patch.visibility || Object.values(details).some((v) => v !== undefined)) {
      const { shown, hidden } = splitDetails({ ...event, ...rest, ...defined(details) });
      Object.assign(update, shown);
      if (hidden) batch.set(privateDoc(eventId, "details"), hidden);
      else if (event.visibility === "private") batch.delete(privateDoc(eventId, "details"));
    }

    const exact = exactLocation ?? location.exact;
    if (exact && (exactLocation || address !== undefined || postalCode !== undefined)) {
      batch.set(privateDoc(eventId, "location"), {
        exact,
        address: address ?? location.address,
        postalCode: postalCode ?? location.postalCode ?? null,
      });
      const { approx } = location;
      update["location.approx"] = circleStillFits(exact, approx)
        ? { ...approx, areaLabel: areaLabel ?? approx.areaLabel }
        : approximateLocation(exact, areaLabel ?? approx.areaLabel, secureRandom);
    }
    batch.update(doc(getDb(), "events", eventId), update);
    await batch.commit();
  },

  async cancelEvent(eventId) {
    // `onEventUpdated` tells the guests and closes open requests.
    await updateDoc(doc(getDb(), "events", eventId), {
      status: "cancelled",
      updatedAt: serverTimestamp(),
    });
  },

  async listEventsHostedBy(userId) {
    await getFirebaseAuth().authStateReady();
    const mine = getFirebaseAuth().currentUser?.uid === userId;
    return readList(
      query(
        collection(getDb(), "events"),
        where("hostId", "==", userId),
        // The rules only let others see these two, so the query has to say so.
        ...(mine ? [] : [where("visibility", "in", ["public", "private"])]),
        orderBy("startsAt", "desc"),
        limit(50),
      ),
      eventModel,
    );
  },

  async listEventsAttending(userId) {
    const rows = await readList(
      query(
        collection(getDb(), "eventMembers"),
        where("userId", "==", userId),
        where("role", "==", "guest"),
        orderBy("joinedAt", "desc"),
        limit(60),
      ),
      memberModel,
    );
    const pages = await Promise.all(
      chunk(rows.map((m) => m.eventId), 10).map((ids) =>
        readList(query(collection(getDb(), "events"), where("__name__", "in", ids)), eventModel),
      ),
    );
    return pages.flat().sort((a, b) => b.startsAt - a.startsAt);
  },

  // -- requests -----------------------------------------------------------------
  async requestToJoin(eventId, userId, message, plusOnes) {
    const db = getDb();
    const [event, birthDate] = await Promise.all([
      getDoc(doc(db, "events", eventId)).then((snap) => readDoc(eventModel, snap)),
      firebaseApi.getBirthDate(userId),
    ]);
    const age = birthDate === null ? null : ageOn(birthDate);
    assertCanAsk(event, userId, age);
    let user = await requireMe(userId);
    if (age !== null && user.age !== age) {
      // They had a birthday. The host's card shows the age on the profile.
      await updateDoc(doc(db, "users", userId), { age, updatedAt: serverTimestamp() });
      user = { ...user, age };
    }
    await setDoc(doc(db, "eventRequests", `${eventId}_${userId}`), {
      eventId,
      userId,
      user: { ...person(user), age: user.age, attended: user.stats.attended },
      hostId: event!.hostId,
      status: "pending",
      message,
      plusOnes,
      answeredAt: null,
      createdAt: serverTimestamp(),
    });
    // `onRequestWritten` updates the counter and tells the host.
  },

  async cancelJoinRequest(eventId, userId) {
    await updateDoc(doc(getDb(), "eventRequests", `${eventId}_${userId}`), {
      status: "cancelled",
      answeredAt: serverTimestamp(),
    });
  },

  async respondToRequest(requestId, decision) {
    // On the server, because only there two answers at once can't overfill the party.
    await httpsCallable(getFbFunctions(), "decideRequest")({ requestId, decision });
  },

  subscribeEventRequests(eventId, cb, onError) {
    return watchList(
      "eventRequests",
      query(
        collection(getDb(), "eventRequests"),
        where("eventId", "==", eventId),
        orderBy("createdAt", "desc"),
      ),
      requestModel,
      cb,
      onError,
    );
  },

  subscribeMyRequests(userId, cb, onError) {
    return watchList(
      "myRequests",
      query(
        collection(getDb(), "eventRequests"),
        where("userId", "==", userId),
        orderBy("createdAt", "desc"),
        limit(50),
      ),
      requestModel,
      cb,
      onError,
    );
  },

  subscribeMyMembership(eventId, userId, cb, onError) {
    // By query: the rules can't say who may read a row that isn't there.
    return watchList(
      "myMembership",
      query(
        collection(getDb(), "eventMembers"),
        where("userId", "==", userId),
        where("eventId", "==", eventId),
      ),
      memberModel,
      (rows) => cb(rows[0] ?? null),
      onError,
    );
  },

  subscribeMembers(eventId, cb, onError) {
    return watchList(
      "members",
      query(
        collection(getDb(), "eventMembers"),
        where("eventId", "==", eventId),
        orderBy("joinedAt", "asc"),
      ),
      memberModel,
      cb,
      onError,
    );
  },

  async checkIn(eventId, userId) {
    await updateDoc(doc(getDb(), "eventMembers", `${eventId}_${userId}`), {
      checkedInAt: serverTimestamp(),
    });
  },

  // -- chats -------------------------------------------------------------------
  subscribeChats(userId, cb, onError) {
    return watchList(
      "chats",
      query(
        collection(getDb(), "chats"),
        where("participantIds", "array-contains", userId),
        orderBy("updatedAt", "desc"),
        limit(50),
      ),
      chatModel,
      cb,
      onError,
    );
  },

  subscribeMessages(chatId, count, cb, onError) {
    return watchList(
      "messages",
      query(
        collection(getDb(), "chats", chatId, "messages"),
        orderBy("createdAt", "asc"),
        limitToLast(count),
      ),
      messageModel,
      cb,
      onError,
      // Also when the server confirms one, so "Sending" goes away.
      true,
    );
  },

  async sendMessage(senderId, input) {
    const db = getDb();
    const me = await requireMe(senderId);
    const type = input.type ?? "text";
    const messageRef = doc(collection(db, "chats", input.chatId, "messages"));
    let mediaUrl = input.mediaUrl ?? null;
    if (mediaUrl && !isRemoteMediaUrl(mediaUrl)) {
      mediaUrl = await uploadPhoto({
        uri: mediaUrl,
        path: `chatMedia/${input.chatId}/${messageRef.id}.jpg`,
        ownerId: senderId,
      });
    }
    await setDoc(messageRef, {
      chatId: input.chatId,
      senderId,
      sender: face(me),
      type,
      text: input.text ?? "",
      mediaUrl,
      mediaAspectRatio: input.mediaAspectRatio ?? null,
      replyTo: input.replyTo ?? null,
      reactions: {},
      createdAt: serverTimestamp(),
    });
    // `onMessageCreated` updates the preview, the unread counts and typing.
  },

  async markChatRead(chatId, userId) {
    await updateDoc(doc(getDb(), "chats", chatId), {
      [`unread.${userId}`]: 0,
      [`readAt.${userId}`]: serverTimestamp(),
    });
  },

  async setChatMuted(chatId, userId, muted) {
    await updateDoc(doc(getDb(), "chats", chatId), {
      mutedBy: muted ? arrayUnion(userId) : arrayRemove(userId),
    });
  },

  async setTyping(chatId, userId, typing) {
    await updateDoc(doc(getDb(), "chats", chatId), {
      [`typing.${userId}`]: typing ? serverTimestamp() : deleteField(),
    });
  },

  async ensureDmChat(userId, otherUserId) {
    if (userId === otherUserId) throw new AppError(copy.errors.youCantMessageYourself);
    const db = getDb();
    const [low, high] = [userId, otherUserId].sort();
    const chatId = `dm_${low}_${high}`;
    const existing = await getDoc(doc(db, "chats", chatId));
    if (existing.exists()) {
      // Once, a stranger could take this place. Never open such a chat as theirs.
      const ids: unknown = existing.data().participantIds;
      if (Array.isArray(ids) && ids.includes(userId) && ids.includes(otherUserId)) return chatId;
      throw new AppError(copy.errors.thisChatIsntAvailable);
    }
    const [me, other] = await Promise.all([
      requireMe(userId),
      requireUser(otherUserId, "That person isn't here anymore."),
    ]);
    await setDoc(doc(db, "chats", chatId), {
      type: "dm",
      eventId: null,
      name: null,
      photoUrl: null,
      // Stable order matches chatId and keeps list queries predictable
      participantIds: [low, high],
      participants: {
        [userId]: face(me),
        [otherUserId]: face(other),
      },
      lastMessage: null,
      unread: {},
      readAt: {},
      typing: {},
      mutedBy: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return chatId;
  },

  async getChat(chatId) {
    return readDoc(chatModel, await getDoc(doc(getDb(), "chats", chatId)));
  },

  async toggleMessageReaction(chatId, messageId, userId, emoji) {
    const ref = doc(getDb(), "chats", chatId, "messages", messageId);
    await runTransaction(getDb(), async (tx) => {
      const message = readDoc(messageModel, await tx.get(ref));
      if (!message) return;
      const users = message.reactions[emoji] ?? [];
      if (users.includes(userId)) {
        tx.update(ref, { [`reactions.${emoji}`]: arrayRemove(userId) });
      } else {
        tx.update(ref, { [`reactions.${emoji}`]: arrayUnion(userId) });
      }
    });
  },

  // -- media -------------------------------------------------------------------
  subscribeEventMedia(eventId, count, cb, onError) {
    return watchList(
      "eventMedia",
      query(
        collection(getDb(), "media"),
        where("eventId", "==", eventId),
        orderBy("createdAt", "desc"),
        limit(count),
      ),
      mediaModel,
      cb,
      onError,
    );
  },

  async getMedia(mediaId) {
    return readDoc(mediaModel, await getDoc(doc(getDb(), "media", mediaId)));
  },

  async uploadMedia(ownerId, input, options) {
    const me = await requireMe(ownerId);
    const mediaRef = doc(collection(getDb(), "media"));
    const place = `media/${input.eventId}/${mediaRef.id}`;
    const { localUri: uri, kind } = input;
    let url: string;
    let thumbUrl: string | null = null;
    if (kind === "video") {
      const still = await videoStill(uri, THUMB_PX);
      thumbUrl = await uploadPhoto({ uri: still, path: `${place}.thumb.jpg`, ownerId, maxPx: THUMB_PX }, {
        signal: options?.signal,
      });
      url = await uploadFile({ uri, path: `${place}.mp4`, ownerId, kind }, options);
    } else {
      thumbUrl = await uploadPhoto({ uri, path: `${place}.thumb.jpg`, ownerId, maxPx: THUMB_PX }, {
        signal: options?.signal,
      });
      url = await uploadPhoto({ uri, path: `${place}.jpg`, ownerId }, options);
    }
    await setDoc(mediaRef, {
      eventId: input.eventId,
      ownerId,
      owner: person(me),
      kind,
      url,
      thumbUrl,
      aspectRatio: input.aspectRatio,
      caption: input.caption,
      likeCount: 0,
      commentCount: 0,
      likedBy: [],
      createdAt: serverTimestamp(),
    });
    return mediaRef.id;
  },

  async deleteMedia(mediaId) {
    await deleteDoc(doc(getDb(), "media", mediaId));
  },

  async toggleMediaLike(mediaId, userId) {
    const ref = doc(getDb(), "media", mediaId);
    await runTransaction(getDb(), async (tx) => {
      const item = readDoc(mediaModel, await tx.get(ref));
      if (!item) return;
      const likedBy = item.likedBy.includes(userId)
        ? item.likedBy.filter((id) => id !== userId)
        : [...item.likedBy, userId];
      tx.update(ref, { likedBy, likeCount: likedBy.length });
    });
  },

  async listMediaComments(mediaId) {
    return readList(
      query(
        collection(getDb(), "media", mediaId, "comments"),
        orderBy("createdAt", "asc"),
        limitToLast(100),
      ),
      commentModel,
    );
  },

  async addMediaComment(mediaId, userId, text) {
    const me = await requireMe(userId);
    await addDoc(collection(getDb(), "media", mediaId, "comments"), {
      mediaId,
      userId,
      user: face(me),
      text,
      createdAt: serverTimestamp(),
    });
    // `onCommentWritten` updates the counter.
  },

  // -- stories ------------------------------------------------------------------
  subscribeStories(_userId, cb, onError) {
    return watchList(
      "stories",
      query(
        collection(getDb(), "stories"),
        where("expiresAt", ">", Timestamp.now()),
        orderBy("expiresAt", "desc"),
        limit(50),
      ),
      storyModel,
      cb,
      onError,
    );
  },

  async postStory(ownerId, input, options) {
    const db = getDb();
    const me = await requireMe(ownerId);
    const event = input.eventId
      ? readDoc(eventModel, await getDoc(doc(db, "events", input.eventId)))
      : null;
    const storyDoc = doc(collection(db, "stories"));
    const place = `stories/${ownerId}/${storyDoc.id}`;
    const { localUri: uri, kind } = input;
    const url =
      kind === "video"
        ? await uploadFile({ uri, path: `${place}.mp4`, ownerId, kind }, options)
        : await uploadPhoto({ uri, path: `${place}.jpg`, ownerId }, options);
    await setDoc(storyDoc, {
      ownerId,
      owner: person(me),
      eventId: event?.id ?? null,
      eventTitle: event?.title ?? null,
      kind,
      url,
      expiresAt: Timestamp.fromMillis(Date.now() + 24 * 3600_000),
      viewedBy: [],
      createdAt: serverTimestamp(),
    });
  },

  async markStoryViewed(storyId, userId) {
    await updateDoc(doc(getDb(), "stories", storyId), {
      viewedBy: arrayUnion(userId),
    });
  },

  async deleteStory(storyId, userId) {
    void userId; // the rules only let the owner do this
    await deleteDoc(doc(getDb(), "stories", storyId));
  },

  // -- social -------------------------------------------------------------------
  subscribeFriendships(userId, cb, onError) {
    return watchList(
      "friendships",
      query(
        collection(getDb(), "friends"),
        where("userIds", "array-contains", userId),
      ),
      friendshipModel,
      cb,
      onError,
    );
  },

  async sendFriendRequest(fromId, toId) {
    const db = getDb();
    const [low, high] = [fromId, toId].sort();
    const [from, to] = await Promise.all([
      requireMe(fromId),
      requireUser(toId, "That person isn't here anymore."),
    ]);
    if (!to.settings.allowFriendRequests) {
      throw new AppError(copy.errors.isntTakingFriendRequests(to.displayName));
    }
    await setDoc(doc(db, "friends", `${low}_${high}`), {
      userIds: [low, high],
      requestedBy: fromId,
      status: "pending",
      users: {
        [fromId]: person(from),
        [toId]: person(to),
      },
      createdAt: serverTimestamp(),
      acceptedAt: null,
    });
  },

  async respondFriendRequest(friendshipId, accept) {
    if (accept) {
      await updateDoc(doc(getDb(), "friends", friendshipId), {
        status: "accepted",
        acceptedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(getDb(), "friends", friendshipId));
    }
  },

  async removeFriend(friendshipId) {
    await deleteDoc(doc(getDb(), "friends", friendshipId));
  },

  // Blocking has to reach rules and counters, and a deleted account leaves
  // copies all over: both wait for Cloud Functions. See `backendHas`.
  subscribeBlocked(_userId, cb) {
    cb([]);
    return () => undefined;
  },
  async blockUser() {
    throw notHereYet();
  },
  async unblockUser() {
    throw notHereYet();
  },
  async deleteAccount() {
    throw notHereYet();
  },

  // -- notifications -------------------------------------------------------------
  subscribeNotifications(userId, cb, onError) {
    return watchList(
      "notifications",
      query(
        collection(getDb(), "notifications"),
        where("userId", "==", userId),
        orderBy("createdAt", "desc"),
        limit(60),
      ),
      notificationModel,
      cb,
      onError,
    );
  },

  async markNotificationRead(notificationId) {
    await updateDoc(doc(getDb(), "notifications", notificationId), { read: true });
  },

  async markAllNotificationsRead(userId) {
    const snap = await getDocs(
      query(
        collection(getDb(), "notifications"),
        where("userId", "==", userId),
        where("read", "==", false),
        limit(100),
      ),
    );
    await Promise.all(
      snap.docs.map((d) => updateDoc(d.ref, { read: true })),
    );
  },

  // -- live extras -----------------------------------------------------------------
  subscribeAnnouncements(eventId, cb, onError) {
    return watchList(
      "announcements",
      query(
        collection(getDb(), "events", eventId, "announcements"),
        orderBy("createdAt", "desc"),
        limit(20),
      ),
      announcementModel,
      (items) =>
        cb(
          items.sort(
            (a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt,
          ),
        ),
      onError,
    );
  },

  async postAnnouncement(eventId, hostId, text, pinned) {
    await addDoc(collection(getDb(), "events", eventId, "announcements"), {
      eventId,
      hostId,
      text,
      pinned,
      createdAt: serverTimestamp(),
    });
  },

  subscribeLiveReactions(eventId, cb) {
    // The newest few, whatever the time on this phone says. The first answer is
    // what floated by before we came in.
    let first = true;
    return onSnapshot(
      query(
        collection(getDb(), "events", eventId, "reactions"),
        orderBy("createdAt", "desc"),
        limit(15),
      ),
      (snap) => {
        const skip = first;
        first = false;
        if (skip) return;
        for (const change of snap.docChanges()) {
          const reaction = change.type === "added" && readDoc(reactionModel, change.doc);
          if (reaction) cb(reaction);
        }
      },
      onListenError("liveReactions"),
    );
  },

  async sendLiveReaction(eventId, userId, emoji) {
    await addDoc(collection(getDb(), "events", eventId, "reactions"), {
      eventId,
      userId,
      emoji,
      createdAt: serverTimestamp(),
    });
  },

  subscribePolls(eventId, cb, onError) {
    return watchList(
      "polls",
      query(
        collection(getDb(), "events", eventId, "polls"),
        orderBy("createdAt", "desc"),
        limit(10),
      ),
      pollModel,
      cb,
      onError,
    );
  },

  async createPoll(eventId, userId, question, options) {
    await addDoc(collection(getDb(), "events", eventId, "polls"), {
      eventId,
      createdBy: userId,
      question,
      options: options.map((label, i) => ({ id: `o${i}`, label, votes: 0 })),
      votedBy: {},
      closesAt: null,
      createdAt: serverTimestamp(),
    });
  },

  async votePoll(eventId, pollId, userId, optionId) {
    // Only the vote. The totals are counted from the votes when read.
    await updateDoc(doc(getDb(), "events", eventId, "polls", pollId), {
      [`votedBy.${userId}`]: optionId,
    });
  },

  // -- safety -------------------------------------------------------------------
  async submitReport(reporterId, targetType, targetId, reason, details) {
    await addDoc(collection(getDb(), "reports"), {
      reporterId,
      targetType,
      targetId,
      reason,
      details,
      status: "open",
      createdAt: serverTimestamp(),
    });
  },
};
