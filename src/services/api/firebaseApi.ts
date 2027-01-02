/**
 * Firebase implementation of the TipsyApi contract.
 *
 * Collections, fields and who may read them: docs/renewal/DATA.md.
 * How documents are read: ./firebaseRead. The key, the door, codes and the end
 * of the night: ./firebaseFeatures.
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
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import type { Chat, PartyExtra, Story, TipsyEvent } from "@/types/models";
import { ageOn } from "@/utils/age";
import { byStart } from "@/utils/eventFilters";
import { storyTag } from "@/utils/eventState";
import { approximateLocation, boundingBox, circleStillFits, distanceKm } from "@/utils/geo";
import { isRemoteMediaUrl } from "@/utils/mediaUrl";
import { nextTurnOfKey } from "@/utils/night";
import { matchesPerson, plain, wordsOf } from "@/utils/search";
import { listenToServer } from "../connection";
import { AppError, reportError } from "../errors";
import { forgetDb, getDb, getFbFunctions, getFirebaseAuth } from "../firebase/app";
import { AVATAR_PX, THUMB_PX, uploadFile, uploadPhoto } from "../firebase/upload";
import { secureRandom } from "../random";
import { videoStill } from "../videoStill";
import { assertCanAsk } from "./checks";
import { firebaseFeatures } from "./firebaseFeatures";
import {
  chunk,
  exceptHidden,
  face,
  forgetHidden,
  getUser,
  onListenError,
  person,
  privateDoc,
  readList,
  requireMe,
  requireUser,
  watchDoc,
  watchList,
  withPrivate,
  withoutHidden,
} from "./firebaseRead";
import type { CreateEventInput, SignUpInput, TipsyApi } from "./types";
import {
  accountModel,
  announcementModel,
  blockModel,
  chatModel,
  commentModel,
  eventModel,
  friendshipModel,
  keyModel,
  mediaModel,
  memberModel,
  messageModel,
  notificationModel,
  pollModel,
  reactionModel,
  readDoc,
  readDocs,
  requestModel,
  storyModel,
  userModel,
} from "../firebase/converters";
import { copy } from "@/copy";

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

const DAY = 24 * 3600_000;
const PAGE = 100;
/** Enough for a region. Beyond that, search needs an index of its own. */
const MAX_SCAN = 500;

// ---------------------------------------------------------------------------

/**
 * Rules from before "Meet people" refuse a party that is without it, and there is
 * nothing to switch off then. So it goes in on its own, after everything else.
 */
const withoutMeet = (off: PartyExtra[]) => off.filter((x) => x !== "meet");
async function switchMeetOff(eventId: string, off: PartyExtra[]) {
  try {
    await updateDoc(doc(getDb(), "events", eventId), { off, updatedAt: serverTimestamp() });
  } catch (error) {
    if ((error as { code?: string }).code !== "permission-denied") throw error;
  }
}

const blocksOf = (userId: string) => query(collection(getDb(), "blocks"), where("byId", "==", userId));

export const firebaseApi: TipsyApi = {
  ...firebaseFeatures,

  // -- auth -------------------------------------------------------------------
  onAuthChanged(cb) {
    return onAuthStateChanged(getFirebaseAuth(), (user) => cb(user?.uid ?? null));
  },

  async signIn(email, password) {
    forgetHidden();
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
    forgetHidden();
    await fbSignOut(getFirebaseAuth());
    await forgetDb();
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
    const profile = doc(getDb(), "users", userId);
    if (userId !== getFirebaseAuth().currentUser?.uid) return watchDoc(profile, userModel, cb, onError);
    const server = listenToServer();
    const stop = watchDoc(profile, userModel, cb, onError, server.heard);
    return () => {
      stop();
      server.stop();
    };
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
    // The longest word finds the fewest people. The others are compared here.
    const [word] = [plain(queryText).replace(/^@/, ""), ...wordsOf(queryText)]
      .filter((w) => !/\s/.test(w))
      .sort((x, y) => y.length - x.length);
    if (!word) return [];
    const found = await readList(
      query(
        collection(getDb(), "users"),
        where("settings.discoverable", "==", true),
        // A function keeps every beginning of every word, up to fifteen letters.
        where("searchKeys", "array-contains", [...word].slice(0, 15).join("")),
        limit(30),
      ),
      userModel,
    );
    const people = await withoutHidden(found, (u) => u.id);
    return people.filter((u) => matchesPerson(u, queryText)).slice(0, 20);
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
    return (await withoutHidden(found, (e) => e.hostId))
      .filter((e) => !box || distanceKm(center!, e.location.approx) <= maxDistanceKm)
      .sort(byStart);
  },

  async getEvent(eventId) {
    const event = readDoc(eventModel, await getDoc(doc(getDb(), "events", eventId)));
    return event && withPrivate(event);
  },

  subscribeEvent(eventId, cb, onError) {
    const me = getFirebaseAuth().currentUser?.uid;
    let event: TipsyEvent | null = null;
    // Two changes in a row: the slower answer to the first must not win.
    let latest = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopKey: (() => void) | undefined;

    const send = async () => {
      const mine = ++latest;
      clearTimeout(timer);
      const turn = event?.keyHour ? nextTurnOfKey(event) : null;
      if (turn && turn - Date.now() < DAY) timer = setTimeout(send, turn - Date.now() + 1000);
      const full = event && (await withPrivate(event));
      if (mine === latest) cb(full);
    };

    // Saying "I'm coming" opens the address, once the server has it.
    const watchKey = () => {
      let answer: string | null | undefined;
      return onSnapshot(
        doc(getDb(), "events", eventId, "keys", me!),
        { includeMetadataChanges: true },
        (snap) => {
          if (snap.metadata.hasPendingWrites) return;
          const now = readDoc(keyModel, snap)?.answer ?? null;
          if (answer !== undefined && answer !== now) send();
          answer = now;
        },
        onListenError(`key of ${eventId}`),
      );
    };

    const stop = watchDoc(
      doc(getDb(), "events", eventId),
      eventModel,
      (found) => {
        event = found;
        const isGuest = me && event && event.hostId !== me && !event.coHostIds.includes(me);
        if (event?.keyHour && isGuest) stopKey ??= watchKey();
        send();
      },
      onError,
    );
    return () => {
      latest = -1;
      clearTimeout(timer);
      stopKey?.();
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
      keyHour: input.keyHour ?? null,
      jobs: input.jobs ?? {},
      // Most parties have everything, and say nothing about it.
      ...(input.off?.length ? { off: withoutMeet(input.off) } : {}),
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
    if (input.entryInfo) batch.set(privateDoc(eventRef.id, "entry"), input.entryInfo);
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
    if (input.off?.includes("meet")) await switchMeetOff(eventRef.id, input.off);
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
      off,
      ...rest
    } = patch;
    const { location } = event;
    const batch = writeBatch(getDb());
    const update: Record<string, unknown> = {
      ...defined({
        ...rest,
        // Only when it changed: a party from before there was a choice has no such field.
        off: off && off.join() !== event.off.join() ? withoutMeet(off) : undefined,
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
    if (off?.includes("meet") && off.join() !== event.off.join()) await switchMeetOff(eventId, off);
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
  async requestToJoin(eventId, userId, message, plusOnes, extras = {}) {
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
      guests: (extras.guests ?? []).map((name, i) => ({ id: `g${i}`, name, status: "with" })),
      guestsOldEnough: extras.guestsOldEnough ?? null,
      job: extras.job ?? null,
    });
    // `onRequestWritten` updates the counter and tells the host.
  },

  async cancelJoinRequest(eventId, userId) {
    await updateDoc(doc(getDb(), "eventRequests", `${eventId}_${userId}`), {
      status: "cancelled",
      answeredAt: serverTimestamp(),
    });
  },

  async respondToRequest(requestId, decision, { withJob = false } = {}) {
    // On the server, because only there two answers at once can't overfill the party.
    await httpsCallable(getFbFunctions(), "decideRequest")({ requestId, decision, withJob });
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
    // Only chats with people I blocked. Whoever blocked me shouldn't show by a missing chat.
    let chats: Chat[] | null = null;
    let blocked: string[] | null = null;
    const send = () => {
      if (!chats || !blocked) return;
      cb(chats.filter((c) => c.type !== "dm" || !c.participantIds.some((id) => blocked!.includes(id))));
    };
    const stopChats = watchList(
      "chats",
      query(
        collection(getDb(), "chats"),
        where("participantIds", "array-contains", userId),
        orderBy("updatedAt", "desc"),
        limit(50),
      ),
      chatModel,
      (rows) => {
        chats = rows;
        send();
      },
      onError,
    );
    const stopBlocked = watchList(
      "blocks",
      blocksOf(userId),
      blockModel,
      (rows) => {
        blocked = rows.map((b) => b.userId);
        send();
      },
      () => {
        // Better every chat than none.
        blocked ??= [];
        send();
      },
    );
    return () => {
      stopChats();
      stopBlocked();
    };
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
      requireUser(otherUserId, copy.errors.thatPersonIsntHere),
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
    // The query's "now" stands still while the app is open.
    const list = exceptHidden<Story>((story) => story.ownerId, (stories) => cb(stories.filter((s) => s.expiresAt > Date.now())));
    const stop = watchList(
      "stories",
      query(
        collection(getDb(), "stories"),
        where("expiresAt", ">", Timestamp.now()),
        orderBy("expiresAt", "desc"),
        limit(50),
      ),
      storyModel,
      list.take,
      onError,
    );
    return () => {
      list.stop();
      stop();
    };
  },

  async postStory(ownerId, input, options) {
    const db = getDb();
    const me = await requireMe(ownerId);
    const event = input.eventId
      ? storyTag(readDoc(eventModel, await getDoc(doc(db, "events", input.eventId))))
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
      requireUser(toId, copy.errors.thatPersonIsntHere),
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

  subscribeBlocked(userId, cb, onError) {
    return watchList(
      "blocks",
      blocksOf(userId),
      blockModel,
      (rows) =>
        cb(
          rows
            .map((b) => ({ userId: b.userId, ...b.user, blockedAt: b.createdAt }))
            .sort((x, y) => y.blockedAt - x.blockedAt),
        ),
      onError,
    );
  },

  async blockUser(userId, otherId) {
    const other = await requireUser(otherId, copy.errors.thatPersonIsntHere);
    await setDoc(doc(getDb(), "blocks", `${userId}_${otherId}`), {
      byId: userId,
      userId: otherId,
      user: person(other),
      createdAt: serverTimestamp(),
    });
    // `onBlockWritten` ends the friendship and closes requests between the two.
  },

  async unblockUser(userId, otherId) {
    await deleteDoc(doc(getDb(), "blocks", `${userId}_${otherId}`));
  },

  async deleteAccount() {
    // Goes through everything they made, so it can take minutes.
    await httpsCallable(getFbFunctions(), "deleteAccount", { timeout: 540_000 })();
    forgetHidden();
    await fbSignOut(getFirebaseAuth());
    await forgetDb();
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
