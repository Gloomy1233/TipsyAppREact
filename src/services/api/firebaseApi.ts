/**
 * Firebase implementation of the TipsyApi contract.
 *
 * Firestore layout (see firebase/firestore.rules for the matching security):
 *   users/{userId}
 *   handles/{handle}              <- public uniqueness index for signup
 *   events/{eventId}
 *   events/{eventId}/private/location   <- exact address, gated by rules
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
 */
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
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
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Timestamp,
  type DocumentReference,
  type FirestoreError,
  type Query,
} from "firebase/firestore";
import {
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
  uploadString,
} from "firebase/storage";
import type { TipsyEvent, UserProfile } from "@/types/models";
import { approximateLocation, boundingBox, distanceKm } from "@/utils/geo";
import { deriveEventState } from "@/utils/eventState";
import { isRemoteMediaUrl } from "@/utils/mediaUrl";
import type {
  CreateEventInput,
  DiscoveryFilters,
  SignUpInput,
  TipsyApi,
} from "./types";
import { reportError } from "../errors";
import { getDb, getFirebaseAuth, getFbStorage } from "../firebase/app";
import {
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
  privateLocationModel,
  reactionModel,
  readDoc,
  readDocs,
  requestModel,
  storyModel,
  userModel,
  type Model,
} from "../firebase/converters";

/** Read a local file:// or content:// URI into a Blob (RN-safe). */
function readLocalUriAsBlob(uri: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.onload = () => {
      const ok = xhr.status === 0 || (xhr.status >= 200 && xhr.status < 300);
      if (!ok || !xhr.response) {
        reject(new Error(`Couldn't read image (${xhr.status})`));
        return;
      }
      resolve(xhr.response as Blob);
    };
    xhr.onerror = () => reject(new Error("Couldn't read local image"));
    xhr.responseType = "blob";
    xhr.open("GET", uri, true);
    xhr.send(null);
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Couldn't encode image"));
        return;
      }
      // data:*/*;base64,XXXX
      const base64 = result.includes(",") ? result.split(",")[1]! : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Couldn't encode image"));
    reader.readAsDataURL(blob);
  });
}

/** Upload a local picker URI to Storage; return a durable https URL. */
async function uploadLocalImage(
  localUri: string,
  storagePath: string,
  ownerId: string,
  contentType = "image/jpeg",
): Promise<string> {
  const fileRef = storageRef(getFbStorage(), storagePath);
  const meta = { contentType, customMetadata: { ownerId } };

  try {
    const blob = await readLocalUriAsBlob(localUri);
    if (!blob.size) throw new Error("Image file was empty");
    await uploadBytes(fileRef, blob, {
      contentType:
        blob.type && (blob.type.startsWith("image/") || blob.type.startsWith("video/"))
          ? blob.type
          : contentType,
      customMetadata: { ownerId },
    });
  } catch {
    // Fallback path used on some Android content:// URIs
    const blob = await (await fetch(localUri)).blob();
    if (!blob.size) throw new Error("Image file was empty");
    const base64 = await blobToBase64(blob);
    await uploadString(fileRef, base64, "base64", meta);
  }
  return getDownloadURL(fileRef);
}

// ---------------------------------------------------------------------------
// Reading. Every document goes through its model in ../firebase/converters.
// ---------------------------------------------------------------------------

const chunk = <T>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

const onListenError = (what: string) => (error: FirestoreError) =>
  reportError(error, `listener ${what}`);

const watchDoc = <T>(
  ref: DocumentReference,
  model: Model<T>,
  cb: (value: T | null) => void,
) => onSnapshot(ref, (snap) => cb(readDoc(model, snap)), onListenError(ref.path));

const watchList = <T>(
  what: string,
  target: Query,
  model: Model<T>,
  cb: (rows: T[]) => void,
) => onSnapshot(target, (snap) => cb(readDocs(model, snap)), onListenError(what));

const getUser = async (userId: string) =>
  readDoc(userModel, await getDoc(doc(getDb(), "users", userId)));

const requireUser = async (userId: string, message: string): Promise<UserProfile> => {
  const user = await getUser(userId);
  if (!user) throw new Error(message);
  return user;
};

/** Adds the exact address when the viewer may read it, and nulls when not. */
async function withPrivateLocation(event: TipsyEvent): Promise<TipsyEvent> {
  let hidden = null;
  try {
    hidden = readDoc(
      privateLocationModel,
      await getDoc(doc(getDb(), "events", event.id, "private", "location")),
    );
  } catch {
    // Permission denied: the viewer is not approved.
  }
  return {
    ...event,
    location: {
      ...event.location,
      exact: hidden?.exact ?? null,
      address: hidden?.address ?? null,
      postalCode: hidden?.postalCode ?? null,
    },
  };
}

// ---------------------------------------------------------------------------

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
    const handle = input.handle.toLowerCase();
    const cred = await createUserWithEmailAndPassword(
      getFirebaseAuth(),
      input.email,
      input.password,
    );
    const userId = cred.user.uid;
    const profile: Omit<UserProfile, "id" | "createdAt" | "updatedAt"> = {
      handle,
      displayName: input.displayName,
      bio: "",
      avatarUrl: null,
      coverUrl: null,
      role: input.role,
      age: input.age,
      interests: input.interests,
      socialLinks: {},
      isVerified: false,
      stats: { hosted: 0, attended: 0, followers: 0, following: 0, rating: 0, ratingCount: 0 },
      lastLocation: null,
      settings: {
        discoverable: true,
        showDistance: true,
        allowFriendRequests: true,
        pushEnabled: true,
      },
    };
    try {
      // Signed-in now — also catches legacy profiles missing a handles/ doc.
      if (!(await firebaseApi.isHandleAvailable(handle))) {
        throw new Error("That handle is taken");
      }
      await runTransaction(getDb(), async (tx) => {
        const handleRef = doc(getDb(), "handles", handle);
        const existing = await tx.get(handleRef);
        if (existing.exists()) {
          throw new Error("That handle is taken");
        }
        tx.set(handleRef, {
          userId,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(getDb(), "users", userId), {
          ...profile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    } catch (e) {
      // Avoid orphan Auth users when the profile write is denied / fails.
      try {
        await deleteUser(cred.user);
      } catch {
        /* session already cleared */
      }
      throw e;
    }
    return userId;
  },

  async signOut() {
    await fbSignOut(getFirebaseAuth());
  },

  async signInAsDemo() {
    throw new Error(
      "Demo session is unavailable when Firebase is configured. Create an account instead.",
    );
  },

  // -- users -------------------------------------------------------------------
  async getProfile(userId) {
    return getUser(userId);
  },

  subscribeProfile(userId, cb) {
    return watchDoc(doc(getDb(), "users", userId), userModel, cb);
  },

  async updateProfile(userId, patch) {
    await updateDoc(doc(getDb(), "users", userId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  },

  async searchUsers(queryText) {
    const q = queryText.trim().toLowerCase();
    if (!q) return [];
    // Prefix search on handle; production would add a search index (Algolia
    // or the Firestore extensions) for full-text.
    const snap = await getDocs(
      query(
        collection(getDb(), "users"),
        where("handle", ">=", q),
        where("handle", "<=", `${q}\uf8ff`),
        limit(20),
      ),
    );
    return readDocs(userModel, snap);
  },

  async isHandleAvailable(handle) {
    const key = handle.toLowerCase();
    // Public handles index — readable before auth during signup.
    const handleSnap = await getDoc(doc(getDb(), "handles", key));
    if (handleSnap.exists()) return false;
    // Legacy fallback for profiles created before the handles index.
    const auth = getFirebaseAuth().currentUser;
    if (!auth) return true;
    const snap = await getDocs(
      query(collection(getDb(), "users"), where("handle", "==", key), limit(1)),
    );
    return snap.empty;
  },

  // -- events ------------------------------------------------------------------
  async listDiscoveryEvents(center, filters: DiscoveryFilters) {
    const constraints = [
      where("status", "in", ["upcoming", "live"]),
      where("visibility", "in",
        filters.visibility === "public"
          ? ["public"]
          : filters.visibility === "private"
            ? ["private"]
            : ["public", "private"]),
      orderBy("startsAt", "asc"),
      limit(80),
    ];
    // Distance pre-filter via bounding box when we know where the user is.
    if (center && filters.maxDistanceKm && filters.maxDistanceKm > 0) {
      const box = boundingBox(center, filters.maxDistanceKm);
      constraints.unshift(
        where("location.approx.latitude", ">=", box.minLat),
        where("location.approx.latitude", "<=", box.maxLat),
      );
    }
    const snap = await getDocs(query(collection(getDb(), "events"), ...constraints));
    let events = readDocs(eventModel, snap);

    // Client-side refinement (Firestore composite limits).
    if (center && filters.maxDistanceKm && filters.maxDistanceKm > 0) {
      events = events.filter(
        (e) => distanceKm(center, e.location.approx) <= filters.maxDistanceKm!,
      );
    }
    if (filters.categories?.length) {
      events = events.filter((e) => filters.categories!.includes(e.category));
    }
    if (filters.music?.length) {
      events = events.filter((e) => e.music.some((m) => filters.music!.includes(m)));
    }
    if (filters.freeOnly) events = events.filter((e) => e.entry.type === "free");
    if (filters.from) events = events.filter((e) => e.endsAt >= filters.from!);
    if (filters.to) events = events.filter((e) => e.startsAt <= filters.to!);
    if (filters.query) {
      const q = filters.query.toLowerCase();
      events = events.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.tags.some((t) => t.toLowerCase().includes(q)) ||
          e.location.city.toLowerCase().includes(q),
      );
    }
    events.sort((a, b) => {
      const order = (e: TipsyEvent) => (deriveEventState(e) === "live" ? 0 : 1);
      return order(a) - order(b) || a.startsAt - b.startsAt;
    });
    return events;
  },

  async listFeaturedEvents() {
    const snap = await getDocs(
      query(
        collection(getDb(), "events"),
        where("isFeatured", "==", true),
        where("status", "in", ["upcoming", "live"]),
        // Must match firestore.rules list constraints on visibility.
        where("visibility", "in", ["public", "private"]),
        orderBy("startsAt", "asc"),
        limit(10),
      ),
    );
    return readDocs(eventModel, snap);
  },

  async getEvent(eventId) {
    const event = readDoc(eventModel, await getDoc(doc(getDb(), "events", eventId)));
    return event && withPrivateLocation(event);
  },

  subscribeEvent(eventId, cb) {
    return watchDoc(doc(getDb(), "events", eventId), eventModel, async (event) => {
      cb(event && (await withPrivateLocation(event)));
    });
  },

  async createEvent(hostId, input: CreateEventInput) {
    const db = getDb();
    const host = await requireUser(hostId, "Host profile missing");

    const eventRef = doc(collection(db, "events"));
    const approx = approximateLocation(input.exactLocation, eventRef.id, input.areaLabel);

    // Never persist file:// / content:// — upload first so covers survive app restarts.
    let coverUrl: string | null = input.coverUrl;
    if (coverUrl && !isRemoteMediaUrl(coverUrl)) {
      coverUrl = await uploadLocalImage(
        coverUrl,
        `eventCovers/${hostId}/${eventRef.id}.jpg`,
        hostId,
      );
    }

    await runTransaction(db, async (tx) => {
      tx.set(eventRef, {
        hostId,
        host: {
          displayName: host.displayName,
          handle: host.handle,
          avatarUrl: host.avatarUrl,
          isVerified: host.isVerified,
          rating: host.stats.rating,
        },
        title: input.title,
        description: input.description,
        category: input.category,
        coverUrl,
        gallery: [],
        startsAt: Timestamp.fromMillis(input.startsAt),
        endsAt: Timestamp.fromMillis(input.endsAt),
        timezone: "Europe/Athens",
        capacity: input.capacity,
        counts: { approved: 1, pending: 0, interested: 0, media: 0 },
        minAge: input.minAge,
        maxAge: null,
        rules: input.rules,
        amenities: input.amenities,
        music: input.music,
        playlistUrl: input.playlistUrl,
        dressCode: input.dressCode,
        entry: input.entry,
        visibility: input.visibility,
        status: "upcoming",
        location: {
          approx,
          city: input.city,
          hiddenUntilApproved: input.hiddenUntilApproved,
        },
        coHostIds: [],
        tags: input.tags,
        isFeatured: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.set(doc(db, "events", eventRef.id, "private", "location"), {
        exact: input.exactLocation,
        address: input.address,
        postalCode: input.postalCode || null,
      });
      tx.set(doc(db, "eventMembers", `${eventRef.id}_${hostId}`), {
        eventId: eventRef.id,
        userId: hostId,
        role: "host",
        user: {
          displayName: host.displayName,
          handle: host.handle,
          avatarUrl: host.avatarUrl,
        },
        checkedInAt: null,
        joinedAt: serverTimestamp(),
      });
      tx.set(doc(db, "chats", `event_${eventRef.id}`), {
        type: "event",
        eventId: eventRef.id,
        name: input.title,
        photoUrl: coverUrl,
        participantIds: [hostId],
        participants: {
          [hostId]: {
            displayName: host.displayName,
            avatarUrl: host.avatarUrl,
          },
        },
        lastMessage: null,
        unread: {},
        typing: {},
        mutedBy: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return eventRef.id;
  },

  async updateEvent(eventId, patch) {
    const db = getDb();
    const {
      exactLocation,
      address,
      postalCode,
      areaLabel,
      city,
      hiddenUntilApproved,
      startsAt,
      endsAt,
      ...rest
    } = patch;
    const update: Record<string, unknown> = { ...rest, updatedAt: serverTimestamp() };
    if (startsAt) update.startsAt = Timestamp.fromMillis(startsAt);
    if (endsAt) update.endsAt = Timestamp.fromMillis(endsAt);
    if (city) update["location.city"] = city;
    if (hiddenUntilApproved !== undefined) {
      update["location.hiddenUntilApproved"] = hiddenUntilApproved;
    }
    if (exactLocation) {
      update["location.approx"] = approximateLocation(
        exactLocation,
        eventId,
        areaLabel ?? "Nearby area",
      );
      await setDoc(
        doc(db, "events", eventId, "private", "location"),
        {
          exact: exactLocation,
          address: address ?? null,
          postalCode: postalCode ?? null,
        },
        { merge: true },
      );
    }
    await updateDoc(doc(db, "events", eventId), update);
  },

  async cancelEvent(eventId) {
    // Cloud Function `onEventCancelled` fans out notifications.
    await updateDoc(doc(getDb(), "events", eventId), {
      status: "cancelled",
      updatedAt: serverTimestamp(),
    });
  },

  async listEventsHostedBy(userId) {
    const snap = await getDocs(
      query(
        collection(getDb(), "events"),
        where("hostId", "==", userId),
        orderBy("startsAt", "desc"),
        limit(50),
      ),
    );
    return readDocs(eventModel, snap);
  },

  async listEventsAttending(userId) {
    const memberSnap = await getDocs(
      query(
        collection(getDb(), "eventMembers"),
        where("userId", "==", userId),
        where("role", "==", "guest"),
        limit(60),
      ),
    );
    const eventIds = readDocs(memberModel, memberSnap).map((m) => m.eventId);
    if (eventIds.length === 0) return [];
    const events: TipsyEvent[] = [];
    for (const ids of chunk(eventIds, 10)) {
      const snap = await getDocs(
        query(collection(getDb(), "events"), where("__name__", "in", ids)),
      );
      events.push(...readDocs(eventModel, snap));
    }
    return events.sort((a, b) => b.startsAt - a.startsAt);
  },

  // -- requests -----------------------------------------------------------------
  async requestToJoin(eventId, userId, message, plusOnes) {
    const db = getDb();
    const user = await requireUser(userId, "Profile missing");
    const event = readDoc(eventModel, await getDoc(doc(db, "events", eventId)));
    if (!event) throw new Error("Event missing");
    await setDoc(doc(db, "eventRequests", `${eventId}_${userId}`), {
      eventId,
      userId,
      user: {
        displayName: user.displayName,
        handle: user.handle,
        avatarUrl: user.avatarUrl,
        age: user.age,
        attended: user.stats.attended,
      },
      hostId: event.hostId,
      status: "pending",
      message,
      plusOnes,
      answeredAt: null,
      createdAt: serverTimestamp(),
    });
    // `onRequestCreated` Cloud Function bumps counters + notifies the host.
  },

  async cancelJoinRequest(eventId, userId) {
    await updateDoc(doc(getDb(), "eventRequests", `${eventId}_${userId}`), {
      status: "cancelled",
      answeredAt: serverTimestamp(),
    });
  },

  async respondToRequest(requestId, decision) {
    // The heavy lifting (membership doc, chat membership, counters,
    // notification) happens in the `onRequestDecided` Cloud Function to keep
    // it atomic and tamper-proof.
    await updateDoc(doc(getDb(), "eventRequests", requestId), {
      status: decision,
      answeredAt: serverTimestamp(),
    });
  },

  subscribeEventRequests(eventId, cb) {
    return watchList(
      "eventRequests",
      query(
        collection(getDb(), "eventRequests"),
        where("eventId", "==", eventId),
        orderBy("createdAt", "desc"),
      ),
      requestModel,
      cb,
    );
  },

  subscribeMyRequests(userId, cb) {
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
    );
  },

  subscribeMembers(eventId, cb) {
    return watchList(
      "members",
      query(
        collection(getDb(), "eventMembers"),
        where("eventId", "==", eventId),
        orderBy("joinedAt", "asc"),
      ),
      memberModel,
      cb,
    );
  },

  async checkIn(eventId, userId) {
    await updateDoc(doc(getDb(), "eventMembers", `${eventId}_${userId}`), {
      checkedInAt: serverTimestamp(),
    });
  },

  // -- chats -------------------------------------------------------------------
  subscribeChats(userId, cb) {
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
    );
  },

  subscribeMessages(chatId, cb) {
    return watchList(
      "messages",
      query(
        collection(getDb(), "chats", chatId, "messages"),
        orderBy("createdAt", "asc"),
        limit(200),
      ),
      messageModel,
      cb,
    );
  },

  async sendMessage(senderId, input) {
    const db = getDb();
    const me = await requireUser(
      senderId,
      "Your profile is missing — try signing out and back in.",
    );
    const type = input.type ?? "text";
    let mediaUrl = input.mediaUrl ?? null;
    if (mediaUrl && !isRemoteMediaUrl(mediaUrl)) {
      mediaUrl = await uploadLocalImage(
        mediaUrl,
        `chatMedia/${input.chatId}/${Date.now()}.jpg`,
        senderId,
      );
    }
    const text = (input.text ?? "").slice(0, 2000);
    if (type === "text" && !text.trim()) {
      throw new Error("Message can't be empty");
    }
    await addDoc(collection(db, "chats", input.chatId, "messages"), {
      chatId: input.chatId,
      senderId,
      sender: { displayName: me.displayName, avatarUrl: me.avatarUrl },
      type,
      text,
      mediaUrl,
      mediaAspectRatio: input.mediaAspectRatio ?? null,
      replyTo: input.replyTo ?? null,
      reactions: {},
      readBy: [senderId],
      createdAt: serverTimestamp(),
    });
    // `onMessageCreated` Cloud Function updates lastMessage/unread and pushes.
    try {
      await updateDoc(doc(db, "chats", input.chatId), {
        [`typing.${senderId}`]: deleteField(),
      });
    } catch {
      /* non-fatal — message already written */
    }
  },

  async markChatRead(chatId, userId) {
    await updateDoc(doc(getDb(), "chats", chatId), {
      [`unread.${userId}`]: 0,
    });
  },

  async setTyping(chatId, userId, typing) {
    await updateDoc(doc(getDb(), "chats", chatId), {
      [`typing.${userId}`]: typing ? serverTimestamp() : deleteField(),
    });
  },

  async ensureDmChat(userId, otherUserId) {
    if (!userId || !otherUserId) throw new Error("Missing user for chat");
    if (userId === otherUserId) throw new Error("You can't message yourself");
    const db = getDb();
    const [low, high] = [userId, otherUserId].sort();
    const chatId = `dm_${low}_${high}`;
    const existing = await getDoc(doc(db, "chats", chatId));
    if (existing.exists()) return chatId;
    const [me, other] = await Promise.all([
      requireUser(userId, "Your profile is missing"),
      requireUser(otherUserId, "That user wasn't found"),
    ]);
    await setDoc(doc(db, "chats", chatId), {
      type: "dm",
      eventId: null,
      name: null,
      photoUrl: null,
      // Stable order matches chatId and keeps list queries predictable
      participantIds: [low, high],
      participants: {
        [userId]: { displayName: me.displayName, avatarUrl: me.avatarUrl },
        [otherUserId]: {
          displayName: other.displayName,
          avatarUrl: other.avatarUrl,
        },
      },
      lastMessage: null,
      unread: {},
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
  subscribeEventMedia(eventId, cb) {
    return watchList(
      "eventMedia",
      query(
        collection(getDb(), "media"),
        where("eventId", "==", eventId),
        orderBy("createdAt", "desc"),
        limit(100),
      ),
      mediaModel,
      cb,
    );
  },

  async uploadMedia(ownerId, input) {
    const db = getDb();
    const me = await requireUser(ownerId, "Your profile is missing");
    const mediaRef = doc(collection(db, "media"));

    const blob = await (await fetch(input.localUri)).blob();
    const ext = input.kind === "video" ? "mp4" : "jpg";
    const path = `media/${input.eventId}/${mediaRef.id}.${ext}`;
    const fileRef = storageRef(getFbStorage(), path);
    await uploadBytes(fileRef, blob, {
      contentType: input.kind === "video" ? "video/mp4" : "image/jpeg",
      customMetadata: { ownerId, eventId: input.eventId },
    });
    const url = await getDownloadURL(fileRef);

    await setDoc(mediaRef, {
      eventId: input.eventId,
      ownerId,
      owner: {
        displayName: me.displayName,
        handle: me.handle,
        avatarUrl: me.avatarUrl,
      },
      kind: input.kind,
      url,
      thumbUrl: url, // `processMedia` Cloud Function swaps in a real thumbnail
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
      if (item.likedBy.includes(userId)) {
        tx.update(ref, { likedBy: arrayRemove(userId), likeCount: increment(-1) });
      } else {
        tx.update(ref, { likedBy: arrayUnion(userId), likeCount: increment(1) });
      }
    });
  },

  async listMediaComments(mediaId) {
    const snap = await getDocs(
      query(
        collection(getDb(), "media", mediaId, "comments"),
        orderBy("createdAt", "asc"),
        limit(100),
      ),
    );
    return readDocs(commentModel, snap);
  },

  async addMediaComment(mediaId, userId, text) {
    const db = getDb();
    const me = await requireUser(userId, "Your profile is missing");
    await addDoc(collection(db, "media", mediaId, "comments"), {
      mediaId,
      userId,
      user: { displayName: me.displayName, avatarUrl: me.avatarUrl },
      text,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, "media", mediaId), { commentCount: increment(1) });
  },

  // -- stories ------------------------------------------------------------------
  subscribeStories(_userId, cb) {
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
    );
  },

  async postStory(ownerId, input) {
    const db = getDb();
    const me = await requireUser(ownerId, "Your profile is missing");
    let eventTitle: string | null = null;
    if (input.eventId) {
      const event = readDoc(eventModel, await getDoc(doc(db, "events", input.eventId)));
      eventTitle = event?.title ?? null;
    }
    const storyDoc = doc(collection(db, "stories"));
    const ext = input.kind === "video" ? "mp4" : "jpg";
    const contentType = input.kind === "video" ? "video/mp4" : "image/jpeg";
    const url = await uploadLocalImage(
      input.localUri,
      `stories/${ownerId}/${storyDoc.id}.${ext}`,
      ownerId,
      contentType,
    );
    await setDoc(storyDoc, {
      ownerId,
      owner: { displayName: me.displayName, handle: me.handle, avatarUrl: me.avatarUrl },
      eventId: input.eventId,
      eventTitle,
      kind: input.kind,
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
    const ref = doc(getDb(), "stories", storyId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    if (snap.data().ownerId !== userId) {
      throw new Error("You can only remove your own stories");
    }
    await deleteDoc(ref);
  },

  // -- social -------------------------------------------------------------------
  subscribeFriendships(userId, cb) {
    return watchList(
      "friendships",
      query(
        collection(getDb(), "friends"),
        where("userIds", "array-contains", userId),
      ),
      friendshipModel,
      cb,
    );
  },

  async sendFriendRequest(fromId, toId) {
    const db = getDb();
    const [low, high] = [fromId, toId].sort();
    const [from, to] = await Promise.all([
      requireUser(fromId, "Your profile is missing"),
      requireUser(toId, "That user wasn't found"),
    ]);
    await setDoc(doc(db, "friends", `${low}_${high}`), {
      userIds: [low, high],
      requestedBy: fromId,
      status: "pending",
      users: {
        [fromId]: { displayName: from.displayName, handle: from.handle, avatarUrl: from.avatarUrl },
        [toId]: { displayName: to.displayName, handle: to.handle, avatarUrl: to.avatarUrl },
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

  // -- notifications -------------------------------------------------------------
  subscribeNotifications(userId, cb) {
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
  subscribeAnnouncements(eventId, cb) {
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
    return onSnapshot(
      query(
        collection(getDb(), "events", eventId, "reactions"),
        where("createdAt", ">", Timestamp.now()),
        orderBy("createdAt", "asc"),
      ),
      (snap) => {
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

  subscribePolls(eventId, cb) {
    return watchList(
      "polls",
      query(
        collection(getDb(), "events", eventId, "polls"),
        orderBy("createdAt", "desc"),
        limit(10),
      ),
      pollModel,
      cb,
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
    const ref = doc(getDb(), "events", eventId, "polls", pollId);
    await runTransaction(getDb(), async (tx) => {
      const poll = readDoc(pollModel, await tx.get(ref));
      if (!poll) return;
      const prev = poll.votedBy[userId];
      if (prev === optionId) return;
      const options = poll.options.map((o) => {
        if (o.id === prev) return { ...o, votes: Math.max(0, o.votes - 1) };
        if (o.id === optionId) return { ...o, votes: o.votes + 1 };
        return o;
      });
      tx.update(ref, { options, [`votedBy.${userId}`]: optionId });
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
