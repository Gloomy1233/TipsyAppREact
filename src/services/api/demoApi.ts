/**
 * Bundled demo backend.
 *
 * Implements the full TipsyApi contract against an in-memory database with
 * a tiny pub/sub layer, so every screen behaves exactly like it does with
 * Firestore listeners (optimistic UI, live updates, unread counters, ...).
 * State survives reloads via the storage facade.
 */
import type {
  AppNotification,
  Chat,
  EventMember,
  EventRequest,
  JobKind,
  LiveReaction,
  MediaItem,
  Message,
  TipsyEvent,
  UserProfile,
} from "@/types/models";
import { ageOn } from "@/utils/age";
import { byStart } from "@/utils/eventFilters";
import { fullDate } from "@/utils/datetime";
import { deriveEventState, placesLeft, storyTag } from "@/utils/eventState";
import { approximateLocation, circleStillFits, distanceKm } from "@/utils/geo";
import { AppError, reportError } from "@/services/errors";
import { ADDRESS_CLOSES, inKeyHour, jobTimes, keyOpensAt, nextTurnOfKey, JOB_KINDS } from "@/utils/night";
import { matchesPerson } from "@/utils/search";
import { secureRandom } from "@/services/random";
import { markYesSeen } from "@/services/yesSeen";
import { storage, StorageKeys } from "@/services/storage";
import { assertCanAsk, withoutPlayer } from "./checks";
import { createDemoFeatures, refuse } from "./demoFeatures";
import { leaveRooms } from "./demoMeet";
import { createDemoTricks } from "./demoTricks";
import { demoPing, messageFrom, takeBackPing, testPings } from "./demoPings";
import type {
  CreateEventInput,
  ProfileInput,
  SendMessageInput,
  SignUpInput,
  TipsyApi,
  Unsubscribe,
  UploadMediaInput,
} from "./types";
import {
  DEMO_USER_ID,
  HALFWAY_USER_ID,
  NOTHING_EXTRA,
  SEED_VERSION,
  buildDemoCity,
  syncCounts,
  type DemoDb,
} from "./seed";
import { copy } from "@/copy";
import { dayAndArea } from "@/utils/pings";

const LATENCY_MS = 140;
const wait = (ms = LATENCY_MS) => new Promise((r) => setTimeout(r, ms));
const uid = () => `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

// ---------------------------------------------------------------------------
// Database + pub/sub
// ---------------------------------------------------------------------------

/** Built on first use, so the live app doesn't pay for a city nobody visits. */
let db: DemoDb = null as unknown as DemoDb;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

/** Records made in the app carry an id from `uid()`; the seed never uses one. */
const madeHere = (x: { id: string; eventId?: string | null }) =>
  /(^|_)id_/.test(x.id) || /(^|_)id_/.test(x.eventId ?? "");

/** Alex opened every door in the city already, but not the one of the last hour. */
function newCity() {
  const city = buildDemoCity();
  markYesSeen(city.requests.filter((r) => r.status === "approved" && r.answeredAt! < Date.now() - 3_600_000));
  return city;
}

export function openDemoDb() {
  if (!db) loadDemoDb();
}

/**
 * Restores the saved city. Once tonight's party is over the city is rebuilt
 * around the current time, keeping only what was created in the app.
 */
export function loadDemoDb() {
  currentUserId = storage.getString(StorageKeys.authUser) ?? null;
  const saved = storage.getObject<DemoDb & { __v?: number }>(StorageKeys.mockDb);
  if (saved?.__v !== SEED_VERSION) {
    db = newCity();
    return;
  }
  const { __v, ...city } = saved;
  const stillTonight = city.events.some(
    (e) => e.id === "e_rooftop_live" && e.endsAt > Date.now(),
  );
  if (stillTonight) {
    // Saved before this part of the city existed.
    db = { ...city, answers: city.answers ?? [] };
    runAnswers();
    return;
  }
  const fresh = newCity();
  db = Object.fromEntries(
    Object.entries(fresh).map(([key, seeded]) => [
      key,
      [...(city[key as keyof DemoDb] as { id: string }[]).filter(madeHere), ...seeded],
    ]),
  ) as unknown as DemoDb;
  // The rebuilt parties don't know yet that they were hosted again.
  for (const e of db.events) {
    if (madeHere(e) && e.previous?.albumShared) shareAlbum(e.previous.id, e.id);
  }
  syncCounts(db);
}

const shareAlbum = (earlierId: string, laterId: string) => {
  const earlier = db.events.find((e) => e.id === earlierId);
  if (earlier) earlier.albumOpenTo = [laterId, ...earlier.albumOpenTo].slice(0, 3);
};

/** Puts the city back to its original state and refreshes every open screen. */
export function resetDemoDb() {
  const me = db?.users.find((u) => u.id === currentUserId);
  db = newCity();
  if (me && madeHere(me)) db.users.push(me);
  notify(...(listeners.keys() as Iterable<Topic>));
}

const persist = () => {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    storage.setObject(StorageKeys.mockDb, { ...db, __v: SEED_VERSION });
  }, 400);
};

export type Topic =
  | "events"
  | "requests"
  | "members"
  | "chats"
  | "messages"
  | "media"
  | "stories"
  | "friendships"
  | "notifications"
  | "announcements"
  | "polls"
  | "users"
  | "blocks"
  | "keys"
  | "door"
  | "invites"
  | "ending"
  | "games"
  | "notes"
  | "neighbours"
  | "meet";

const listeners = new Map<Topic, Set<() => void>>();

/**
 * Tells the screens and saves nothing. For what the others do by themselves, a
 * move every second all night: saving writes the whole city to the phone.
 */
const tell = (...topics: Topic[]) => {
  for (const t of topics) {
    listeners.get(t)?.forEach((fn) => fn());
  }
};
const notify = (...topics: Topic[]) => {
  tell(...topics);
  persist();
};

const on = (topic: Topic, fn: () => void): Unsubscribe => {
  if (!listeners.has(topic)) listeners.set(topic, new Set());
  listeners.get(topic)!.add(fn);
  fn();
  return () => listeners.get(topic)?.delete(fn);
};

// Reaction stream (ephemeral, not stored)
const reactionListeners = new Map<string, Set<(r: LiveReaction) => void>>();

// ---------------------------------------------------------------------------
// Auth session
// ---------------------------------------------------------------------------

/** Read from storage in `loadDemoDb`: before that, storage hasn't loaded. */
let currentUserId: string | null = null;
const authListeners = new Set<(id: string | null) => void>();

const setSession = (id: string | null) => {
  // Whoever asked has left the phone. Now you can be the host and answer yourself.
  if (id !== currentUserId) db.answers = [];
  currentUserId = id;
  if (id) storage.set(StorageKeys.authUser, id);
  else storage.delete(StorageKeys.authUser);
  authListeners.forEach((fn) => fn(id));
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const userSnap = (u: UserProfile) => ({
  displayName: u.displayName,
  handle: u.handle,
  avatarUrl: u.avatarUrl,
});

const faceOf = (u: UserProfile) => ({ displayName: u.displayName, avatarUrl: u.avatarUrl });

const getUser = (id: string): UserProfile => {
  const u = db.users.find((x) => x.id === id);
  if (!u) throw new AppError(copy.errors.thatPersonIsntHere);
  return u;
};

const pushNotification = (
  n: Omit<AppNotification, "id" | "read" | "createdAt">,
) => {
  db.notifications.unshift({
    ...n,
    id: uid(),
    read: false,
    createdAt: Date.now(),
  });
  notify("notifications");
};

/** Whoever of the two did it, neither can reach the other. */
const blockedBetween = (a: string | null, b: string | null) =>
  db.blocks.some((x) => (x.byId === a && x.userId === b) || (x.byId === b && x.userId === a));

const eventOf = (id: string) => db.events.find((e) => e.id === id);

const isHost = (event: TipsyEvent, userId: string | null) =>
  userId !== null && (event.hostId === userId || event.coHostIds.includes(userId));

const isInside = (event: TipsyEvent, userId: string | null) =>
  isHost(event, userId) ||
  db.members.some((m) => m.eventId === event.id && m.userId === userId);

/** Hosts always see the address. A guest needs an open key, where the party has a key hour. */
const keyTurned = (event: TipsyEvent, userId: string | null) =>
  !event.keyHour ||
  (inKeyHour(event) &&
    db.keys.some((k) => k.eventId === event.id && k.userId === userId && k.answer === "coming"));

/**
 * The party as this person may see it, like the live rules: the address, a
 * private party's details and the guest list are for people who are in.
 * Always a new object, as Firestore does, so React sees the change.
 */
const seenBy = (event: TipsyEvent, viewerId: string | null): TipsyEvent => {
  const host = isHost(event, viewerId);
  const inside = isInside(event, viewerId);
  const open = Date.now() < event.endsAt + ADDRESS_CLOSES;
  const address =
    host || (open && ((inside && keyTurned(event, viewerId)) || (!event.location.hiddenUntilApproved && event.visibility !== "inviteOnly")));
  const detailsHidden = event.visibility === "private" && !inside;
  return {
    ...event,
    ...(detailsHidden && { description: "", rules: [], playlistUrl: null, dressCode: null }),
    detailsHidden,
    guestPreview:
      event.visibility === "public"
        ? db.members
            .filter((m) => m.eventId === event.id)
            .sort((a, b) => a.joinedAt - b.joinedAt)
            .slice(0, 6)
            .map((m) => ({
              displayName: m.user.displayName.split(" ")[0],
              avatarUrl: m.user.avatarUrl,
            }))
        : [],
    location: address
      ? { ...event.location }
      : { ...event.location, exact: null, address: null, postalCode: null },
  };
};

const mayOpen = (event: TipsyEvent, viewerId: string | null) =>
  isInside(event, viewerId) ||
  // Asked with a code while it was full: they may see what they wait for.
  db.requests.some((r) => r.id === `${event.id}_${viewerId}` && r.status === "pending") ||
  (event.visibility !== "inviteOnly" && !blockedBetween(event.hostId, viewerId));

const NO_ACCESS = () =>
  new AppError(copy.errors.youDontHaveAccess, "forbidden");

/** Tells everyone on the list but the host. */
const tellGuests = (event: TipsyEvent, type: AppNotification["type"], title: string, body: string) =>
  db.members
    .filter((m) => m.eventId === event.id && m.userId !== event.hostId)
    .forEach((m) =>
      pushNotification({
        userId: m.userId,
        type,
        title,
        body,
        imageUrl: event.coverUrl,
        data: { eventId: event.id },
      }),
    );

/** Requests that nobody can answer anymore are closed. Returns who was waiting. */
const closePending = (eventId: string): string[] => {
  const open = db.requests.filter((r) => r.eventId === eventId && r.status === "pending");
  open.forEach((r) => {
    r.status = "cancelled";
    r.answeredAt = Date.now();
  });
  const event = eventOf(eventId);
  if (event) event.counts.pending = 0;
  return open.map((r) => r.userId);
};

/** On the list and in the chat. `places` is 0 for a friend's friend: theirs was counted already. */
const addGuest = (
  event: TipsyEvent,
  userId: string,
  { plusOnes, places, job = null }: { plusOnes: number; places: number; job?: JobKind | null },
) => {
  const user = getUser(userId);
  // An answer from an earlier time on the list doesn't open the address now.
  db.keys = db.keys.filter((k) => k.id !== `${event.id}_${userId}`);
  event.counts.approved += places;
  db.members.push({
    id: `${event.id}_${userId}`,
    eventId: event.id,
    userId,
    role: "guest",
    user: userSnap(user),
    plusOnes,
    checkedInAt: null,
    joinedAt: Date.now(),
    job: job && jobTimes(event, job),
  });
  if (job) event.jobsTaken = [...event.jobsTaken, job];
  const chat = db.chats.find((c) => c.eventId === event.id);
  if (chat && !chat.participantIds.includes(userId)) {
    chat.participantIds.push(userId);
    chat.participants[userId] = faceOf(user);
  }
};

/** Off the list and out of the chat, with everything they had at this party. */
/** Away from one table, or from all of them. A dealer hands on the cards. */
const getUp = (userId: string, eventId?: string) => {
  const from = (id: string) => !eventId || id === eventId;
  db.games = db.games.flatMap((game) => {
    if (!from(game.id) || !game.players.includes(userId)) return [game];
    const left = withoutPlayer(game, userId);
    return left ? [{ ...game, ...left }] : [];
  });
  db.gameAnswers = db.gameAnswers.filter((a) => a.userId !== userId || !from(a.eventId));
};

const removeGuest = (event: TipsyEvent, request: EventRequest) => {
  event.counts.approved -= 1 + request.plusOnes;
  if (request.jobGiven) event.jobsTaken = event.jobsTaken.filter((kind) => kind !== request.job);
  Object.assign(request, { job: null, jobGiven: false });
  const isTheirs = (x: { eventId: string; userId: string }) =>
    x.eventId === event.id && x.userId === request.userId;
  db.members = db.members.filter((m) => !isTheirs(m));
  db.keys = db.keys.filter((k) => !isTheirs(k));
  db.rings = db.rings.filter((x) => !isTheirs(x));
  getUp(request.userId, event.id);
  leaveRooms({ db: () => db, uid, blockedBetween }, request.userId, event.id);
  db.doors.forEach((d) => {
    if (d.id === event.id) d.people = d.people.filter((id) => id !== request.userId);
  });
  db.invites.forEach((i) => {
    if (i.eventId === event.id && i.fromId === request.userId) i.closed = true;
  });
  const chat = db.chats.find((c) => c.eventId === event.id);
  if (chat) {
    chat.participantIds = chat.participantIds.filter((id) => id !== request.userId);
    delete chat.participants[request.userId];
  }
};

/** The party moved, or its jobs did. Whoever has one keeps it at its new time. */
const syncNight = (event: TipsyEvent, startedAt: number) => {
  if (startedAt !== event.startsAt && (keyOpensAt(event) ?? 0) > Date.now()) {
    // A yes for Saturday isn't a yes for Sunday.
    db.keys = db.keys.filter((k) => k.eventId !== event.id);
  }
  event.jobsTaken = JOB_KINDS.filter((kind) => event.jobsTaken.includes(kind) && jobTimes(event, kind));
  db.requests.forEach((r) => {
    if (r.eventId !== event.id || !r.jobGiven) return;
    const times = r.job && jobTimes(event, r.job);
    if (!times) Object.assign(r, { job: null, jobGiven: false });
    const member = db.members.find((m) => m.id === r.id);
    if (member) member.job = times;
  });
  db.liftNotes.forEach((n) => {
    if (n.eventId === event.id) Object.assign(n, { startsAt: event.startsAt, endsAt: event.endsAt });
  });
};

const tellHosts = (event: TipsyEvent, type: AppNotification["type"], title: string, body: string, by: UserProfile) =>
  [event.hostId, ...event.coHostIds].forEach((userId) =>
    pushNotification({
      userId,
      type,
      title,
      body,
      imageUrl: by.avatarUrl,
      data: { eventId: event.id, byId: by.id },
    }),
  );

const profileOf = (id: string, input: ProfileInput): UserProfile => ({
  id,
  handle: input.handle.toLowerCase(),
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
  createdAt: Date.now(),
  updatedAt: Date.now(),
});

/** Someone who blocked you looks as if they had left. */
const personSeen = (userId: string): UserProfile | null => {
  const u = db.users.find((x) => x.id === userId);
  const hidden = db.blocks.some((b) => b.byId === userId && b.userId === currentUserId);
  return u && !hidden ? { ...u } : null;
};

const callOff = (e: TipsyEvent) => {
  e.status = "cancelled";
  e.updatedAt = Date.now();
  const title = "Party called off";
  const body = `${e.title} isn't happening. The host called it off.`;
  tellGuests(e, "eventCancelled", title, body);
  db.liftNotes.forEach((n) => {
    if (n.eventId === e.id) n.closed = true;
  });
  closePending(e.id).forEach((userId) =>
    pushNotification({
      userId,
      type: "eventCancelled",
      title,
      body,
      imageUrl: e.coverUrl,
      data: { eventId: e.id },
    }),
  );
};

// ---------------------------------------------------------------------------
// API implementation
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Hosts who answer by themselves
// ---------------------------------------------------------------------------

const LOOKS_AFTER_MS = 4000;
const ANSWERS_AFTER_MS = 8000;
/** Without pings there is an offer to read first, and the phone's own question. */
const ANSWERS_WITHOUT_PINGS_MS = 20_000;
/** Maria waits for you: ask, sign in as her, and see what the guest sees. */
const ANSWERED_BY_HAND = "e_open_air";

const answerKey = (requestId: string) => `answer:${requestId}`;
let answerTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * The host looks after four seconds and says yes some time later. Goes by the
 * clock, not by a timer: with the app closed, only the ping arrives on time.
 */
function runAnswers() {
  if (answerTimer) clearTimeout(answerTimer);
  answerTimer = null;
  const now = Date.now();
  for (const { id, looksAt, at } of [...db.answers]) {
    const request = db.requests.find((r) => r.id === id);
    if (request?.status !== "pending") {
      db.answers = db.answers.filter((a) => a.id !== id);
      continue;
    }
    if (!request.seenAt && now >= looksAt) {
      request.seenAt = now;
      notify("requests");
    }
    if (now >= at) {
      db.answers = db.answers.filter((a) => a.id !== id);
      // Somebody else may have taken the last place meanwhile.
      demoApi.respondToRequest(id, "approved").catch((e) => reportError(e, "the demo host's answer"));
    }
  }
  const next = db.answers.flatMap(({ looksAt, at }) => [looksAt, at]).filter((t) => t > now);
  if (next.length) answerTimer = setTimeout(runAnswers, Math.min(...next) - now + 20);
}

/** Starts the wait, or starts it again. The ping is set now, or it wouldn't come once the app is closed. */
function hostWillAnswer(request: EventRequest) {
  const event = eventOf(request.eventId);
  if (!event || event.id === ANSWERED_BY_HAND || 1 + request.plusOnes > placesLeft(event)) return;
  const now = Date.now();
  const pings = db.pings.some((p) => p.id === request.userId && p.tokens.length > 0);
  const at = now + (pings ? ANSWERS_AFTER_MS : ANSWERS_WITHOUT_PINGS_MS);
  const looksAt = now + LOOKS_AFTER_MS;
  db.answers = [...db.answers.filter((a) => a.id !== request.id), { id: request.id, looksAt, at }];
  demoPing(db, currentUserId, {
    key: answerKey(request.id),
    at,
    userId: request.userId,
    kind: "parties",
    title: "You're in",
    body: dayAndArea(event),
    data: { eventId: event.id, type: "requestApproved" },
  });
  runAnswers();
}

/** Every ping that could arrive for whoever is signed in, for trying them out. */
export const demoTestPings = () => testPings(db, currentUserId);

export const demoTricks = createDemoTricks({ db: () => db, notify });

const features = createDemoFeatures({
  db: () => db,
  me: () => currentUserId,
  on,
  notify,
  tell,
  wait,
  uid,
  eventOf,
  getUser,
  userSnap,
  isHost,
  isInside,
  keyTurned,
  blockedBetween,
  addGuest,
  removeGuest,
  pushNotification,
  tellHosts,
});

export const demoApi: TipsyApi = {
  ...features,

  /** Turned on while a host is thinking: there is time again to put the phone away. */
  async addPushToken(userId, token) {
    await features.addPushToken(userId, token);
    const waiting = db.answers.map((a) => db.requests.find((r) => r.id === a.id));
    waiting.forEach((r) => r?.userId === userId && r.status === "pending" && hostWillAnswer(r));
  },

  // -- auth -----------------------------------------------------------------
  onAuthChanged(cb) {
    authListeners.add(cb);
    cb(currentUserId);
    return () => authListeners.delete(cb);
  },

  async signIn(email) {
    await wait(400);
    // Any credentials sign into the demo account; specific demo emails map
    // to other seed users for exploring multiple perspectives.
    const byEmail = db.users.find(
      (u) => `${u.handle}@tipsy.demo` === email.toLowerCase(),
    );
    const halfway = email.toLowerCase() === "halfway@tipsy.demo";
    setSession(byEmail?.id ?? (halfway ? HALFWAY_USER_ID : DEMO_USER_ID));
    return currentUserId!;
  },

  async signUp(input: SignUpInput) {
    await wait(500);
    if (!(await demoApi.isHandleAvailable(input.handle))) {
      throw new AppError(copy.errors.thatHandleIsTaken);
    }
    const id = `u_${uid()}`;
    db.users.push(profileOf(id, input));
    notify("users");
    setSession(id);
    return id;
  },

  async createProfile(userId, input) {
    await wait(300);
    if (!(await demoApi.isHandleAvailable(input.handle))) {
      throw new AppError(copy.errors.thatHandleIsTaken);
    }
    db.users = [...db.users.filter((u) => u.id !== userId), profileOf(userId, input)];
    notify("users");
  },

  async signOut() {
    await wait(200);
    setSession(null);
  },

  async sendPasswordReset() {
    await wait(400);
  },

  async signInAsDemo() {
    await wait(350);
    // Alex may have deleted their account. The next visitor needs them again.
    if (!db.users.some((u) => u.id === DEMO_USER_ID)) resetDemoDb();
    setSession(DEMO_USER_ID);
    return DEMO_USER_ID;
  },

  // -- users ------------------------------------------------------------------
  async getProfile(userId) {
    await wait();
    return personSeen(userId);
  },

  subscribeProfile(userId, cb) {
    const send = () => cb(personSeen(userId));
    const off1 = on("users", send);
    const off2 = on("blocks", send);
    return () => {
      off1();
      off2();
    };
  },

  async updateProfile(userId, patch) {
    await wait();
    const u = getUser(userId);
    Object.assign(u, patch, { updatedAt: Date.now() });
    // fan out denormalized snapshots
    db.events.forEach((e) => {
      if (e.hostId === userId) {
        e.host = {
          displayName: u.displayName,
          handle: u.handle,
          avatarUrl: u.avatarUrl,
          isVerified: u.isVerified,
          rating: u.stats.rating,
        };
      }
    });
    db.chats.forEach((c) => {
      if (c.participants[userId]) c.participants[userId] = faceOf(u);
    });
    db.friendships.forEach((f) => {
      if (f.users[userId]) f.users[userId] = userSnap(u);
    });
    notify("users", "events", "chats", "friendships");
  },

  async deleteAccount(userId) {
    await wait(700);
    db.events
      .filter((e) => e.hostId === userId && !["ended", "cancelled"].includes(deriveEventState(e)))
      .forEach(callOff);
    db.events.forEach((e) => {
      const request = db.requests.find((r) => r.id === `${e.id}_${userId}`);
      if (request?.status === "pending") e.counts.pending = Math.max(0, e.counts.pending - 1);
      const member = db.members.find((m) => m.id === `${e.id}_${userId}`);
      if (member) e.counts.approved = Math.max(0, e.counts.approved - 1 - member.plusOnes);
      if (member?.job) e.jobsTaken = e.jobsTaken.filter((kind) => kind !== member.job!.kind);
      e.counts.media -= db.media.filter((m) => m.eventId === e.id && m.ownerId === userId).length;
      e.coHostIds = e.coHostIds.filter((id) => id !== userId);
      if (e.hostId === userId) {
        e.host = { displayName: "Someone who left", handle: "", avatarUrl: null, isVerified: false, rating: 0 };
      }
    });
    const dms = new Set(
      db.chats.filter((c) => c.type === "dm" && c.participantIds.includes(userId)).map((c) => c.id),
    );
    db.media = db.media.filter((m) => m.ownerId !== userId);
    const photos = new Set(db.media.map((m) => m.id));
    db.mediaComments = db.mediaComments.filter((c) => c.userId !== userId && photos.has(c.mediaId));
    db.media.forEach((m) => {
      if (m.likedBy.includes(userId)) {
        m.likedBy = m.likedBy.filter((id) => id !== userId);
        m.likeCount -= 1;
      }
    });
    db.messages = db.messages.filter((m) => m.senderId !== userId && !dms.has(m.chatId));
    db.chats = db.chats.filter((c) => !dms.has(c.id));
    db.chats.forEach((c) => {
      c.participantIds = c.participantIds.filter((id) => id !== userId);
      delete c.participants[userId];
      if (c.lastMessage?.senderId === userId) c.lastMessage = null;
    });
    db.requests = db.requests.filter((r) => r.userId !== userId);
    db.members = db.members.filter((m) => m.userId !== userId);
    db.stories = db.stories.filter((s) => s.ownerId !== userId);
    db.friendships = db.friendships.filter((f) => !f.userIds.includes(userId));
    db.notifications = db.notifications.filter((n) => n.userId !== userId && n.data.userId !== userId);
    db.blocks = db.blocks.filter((b) => b.byId !== userId && b.userId !== userId);
    const others = <T extends { userId: string }>(rows: T[]) => rows.filter((row) => row.userId !== userId);
    db.keys = others(db.keys);
    db.rings = others(db.rings);
    db.songVotes = others(db.songVotes);
    getUp(userId);
    leaveRooms({ db: () => db, uid, blockedBetween }, userId);
    db.rooms.forEach((r) => delete r.players[userId]);
    db.meets = db.meets.filter((m) => !m.userIds.includes(userId));
    db.farewells = others(db.farewells);
    db.farewellNotes = others(db.farewellNotes);
    db.invites = db.invites.filter((i) => i.fromId !== userId);
    db.pings = db.pings.filter((x) => x.id !== userId);
    db.users = db.users.filter((u) => u.id !== userId);
    setSession(null);
    notify(...(listeners.keys() as Iterable<Topic>));
  },

  /** The demo only knows ages. The date is made up to fit. */
  async getBirthDate(userId) {
    const { age } = getUser(userId);
    if (age === null) return null;
    const day = new Date();
    return Date.UTC(day.getUTCFullYear() - age, 0, 1, 12);
  },

  async setBirthDate(userId, birthDate) {
    await wait();
    const u = getUser(userId);
    if (u.age !== null) throw new AppError(copy.errors.yourBirthdayIsAlready);
    u.age = ageOn(birthDate);
    notify("users");
  },

  async searchUsers(query) {
    await wait();
    return db.users
      .filter(
        (u) => u.settings.discoverable && !blockedBetween(u.id, currentUserId) && matchesPerson(u, query),
      )
      .slice(0, 20);
  },

  async isHandleAvailable(handle) {
    await wait(80);
    return !db.users.some(
      (u) => u.handle.toLowerCase() === handle.toLowerCase(),
    );
  },

  // -- events -------------------------------------------------------------------
  async listDiscoveryEvents(center, maxDistanceKm) {
    await wait(250);
    return db.events
      .filter((e) => {
        const state = deriveEventState(e);
        return (
          state !== "ended" &&
          state !== "cancelled" &&
          e.status !== "draft" &&
          e.visibility !== "inviteOnly" &&
          !blockedBetween(e.hostId, currentUserId) &&
          (!center || maxDistanceKm <= 0 || distanceKm(center, e.location.approx) <= maxDistanceKm)
        );
      })
      .sort(byStart)
      .map((e) => seenBy(e, currentUserId));
  },

  async getEvent(eventId) {
    await wait();
    const e = eventOf(eventId);
    if (e && !mayOpen(e, currentUserId)) throw NO_ACCESS();
    return e ? seenBy(e, currentUserId) : null;
  },

  subscribeEvent(eventId, cb, onError) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const send = () => {
      const e = eventOf(eventId);
      clearTimeout(timer);
      const turn = e?.keyHour ? nextTurnOfKey(e) : null;
      if (turn && turn - Date.now() < 24 * 3600_000) timer = setTimeout(send, turn - Date.now() + 1000);
      if (e && !mayOpen(e, currentUserId)) onError?.(NO_ACCESS());
      else cb(e ? seenBy(e, currentUserId) : null);
    };
    const off1 = on("events", send);
    // Being let in, or removed, changes what is shown. So does saying "I'm coming".
    const off2 = on("members", send);
    const off3 = on("keys", send);
    return () => {
      clearTimeout(timer);
      off1();
      off2();
      off3();
    };
  },

  async createEvent(hostId, input: CreateEventInput) {
    await wait(500);
    const host = getUser(hostId);
    const id = `e_${uid()}`;
    const event: TipsyEvent = {
      id,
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
      coverUrl: input.coverUrl,
      coverVideoUrl: input.coverVideoUrl,
      gallery: [],
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      timezone: input.timezone,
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
        exact: input.exactLocation,
        address: input.address,
        postalCode: input.postalCode || null,
        approx: approximateLocation(input.exactLocation, input.areaLabel, secureRandom),
        city: input.city,
        hiddenUntilApproved: input.hiddenUntilApproved,
      },
      coHostIds: [],
      tags: input.tags,
      isFeatured: false,
      guestPreview: [],
      detailsHidden: false,
      previous: input.previous,
      albumOpenTo: [],
      keyHour: input.keyHour ?? null,
      jobs: input.jobs ?? {},
      jobsTaken: [],
      off: input.off ?? [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    db.events.unshift(event);
    if (input.entryInfo) db.entries.push({ id, ...input.entryInfo });
    db.members.push({
      id: `${id}_${hostId}`,
      eventId: id,
      userId: hostId,
      role: "host",
      user: userSnap(host),
      plusOnes: 0,
      checkedInAt: null,
      joinedAt: Date.now(),
      job: null,
    });
    // event group chat
    db.chats.unshift({
      id: `c_event_${id}`,
      type: "event",
      eventId: id,
      name: input.title,
      photoUrl: input.coverUrl,
      participantIds: [hostId],
      participants: { [hostId]: faceOf(host) },
      lastMessage: null,
      unread: {},
      readAt: {},
      typing: {},
      mutedBy: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    host.stats.hosted += 1;
    const earlier = input.previous && eventOf(input.previous.id);
    if (earlier) {
      if (input.previous!.albumShared) shareAlbum(earlier.id, id);
      // Whoever can't find it shouldn't hear about it either.
      if (input.visibility !== "inviteOnly") {
        db.members
          .filter((m) => m.eventId === earlier.id && m.userId !== hostId)
          .forEach((m) =>
            pushNotification({
              userId: m.userId,
              type: "hostedAgain",
              title: `${host.displayName.split(" ")[0]} is hosting again`,
              body: `You were at ${earlier.title}, so you hear it first: ${event.title}.${input.previous!.albumShared ? " Its guests can see your album too." : ""}`,
              imageUrl: event.coverUrl,
              data: { eventId: id },
            }),
          );
      }
    }
    notify("events", "members", "chats", "users");
    return id;
  },

  async updateEvent(eventId, patch) {
    await wait(300);
    const e = eventOf(eventId);
    if (!e) throw new AppError(copy.errors.thisPartyIsntAvailable);
    const {
      exactLocation,
      address,
      postalCode,
      city,
      areaLabel,
      hiddenUntilApproved,
      status,
      ...rest
    } = patch;
    const before = { startsAt: e.startsAt, address: e.location.address };
    Object.assign(e, rest, { updatedAt: Date.now() });
    if (status) e.status = status;
    if (exactLocation) {
      const { approx } = e.location;
      e.location.exact = exactLocation;
      e.location.approx = circleStillFits(exactLocation, approx)
        ? { ...approx, areaLabel: areaLabel ?? approx.areaLabel }
        : approximateLocation(exactLocation, areaLabel ?? approx.areaLabel, secureRandom);
    }
    if (address !== undefined) e.location.address = address;
    if (postalCode !== undefined) e.location.postalCode = postalCode || null;
    if (city) e.location.city = city;
    if (hiddenUntilApproved !== undefined) {
      e.location.hiddenUntilApproved = hiddenUntilApproved;
    }
    syncNight(e, before.startsAt);
    const chat = db.chats.find((c) => c.eventId === eventId);
    if (chat) Object.assign(chat, { name: e.title, photoUrl: e.coverUrl });
    if (e.startsAt !== before.startsAt) {
      tellGuests(e, "eventUpdated", "New time", `${e.title} now starts ${fullDate(e.startsAt, e.timezone)}.`);
    }
    if (e.location.address !== before.address) {
      tellGuests(e, "eventUpdated", "New address", `${e.title} has moved. The new address is on its page.`);
    }
    notify("events", "chats", "members", "requests", "keys", "neighbours");
  },

  async cancelEvent(eventId) {
    await wait(300);
    const e = eventOf(eventId);
    if (!e) return;
    if (deriveEventState(e) === "ended") {
      throw new AppError(copy.errors.thisPartyIsOver);
    }
    callOff(e);
    notify("events", "requests", "neighbours");
  },

  async listEventsHostedBy(userId) {
    await wait();
    return db.events
      .filter((e) => e.hostId === userId && e.status !== "draft")
      .filter((e) => userId === currentUserId || e.visibility !== "inviteOnly")
      .sort((a, b) => b.startsAt - a.startsAt)
      .map((e) => seenBy(e, currentUserId));
  },

  async listEventsAttending(userId) {
    await wait();
    const eventIds = new Set(
      db.members
        .filter((m) => m.userId === userId && m.role === "guest")
        .map((m) => m.eventId),
    );
    return db.events
      .filter((e) => eventIds.has(e.id))
      .sort((a, b) => b.startsAt - a.startsAt)
      .map((e) => seenBy(e, userId));
  },

  // -- requests ------------------------------------------------------------------
  async requestToJoin(eventId, userId, message, plusOnes, extras = {}) {
    await wait(300);
    const user = getUser(userId);
    const found = eventOf(eventId) ?? null;
    assertCanAsk(found, userId, user.age);
    const event = found!;
    if (blockedBetween(event.hostId, userId)) throw NO_ACCESS();
    const id = `${eventId}_${userId}`;
    const existing = db.requests.find((r) => r.id === id);
    if (existing?.status === "pending") return;
    // After a "no", or once in, asking again changes nothing.
    if (existing && existing.status !== "cancelled") throw NO_ACCESS();
    const request: EventRequest = {
      id,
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
      createdAt: Date.now(),
      ...NOTHING_EXTRA,
      guests: (extras.guests ?? []).map((name, i) => ({ id: `g${i}`, name, status: "with", code: null })),
      guestsOldEnough: extras.guestsOldEnough ?? null,
      job: extras.job ?? null,
    };
    if (existing) Object.assign(existing, request);
    else db.requests.push(request);
    event.counts.pending += 1;
    pushNotification({
      userId: event.hostId,
      type: "newRequest",
      title: `${user.displayName} wants to come`,
      body: `They want to come to ${event.title}${plusOnes ? ` (+${plusOnes})` : ""}.`,
      imageUrl: user.avatarUrl,
      data: { eventId, requestId: id },
    });
    hostWillAnswer(existing ?? request);
    notify("requests", "events");
  },

  async cancelJoinRequest(eventId, userId) {
    await wait();
    const r = db.requests.find((x) => x.id === `${eventId}_${userId}`);
    if (!r || r.status !== "pending") return;
    r.status = "cancelled";
    takeBackPing(answerKey(r.id));
    const event = db.events.find((e) => e.id === eventId);
    if (event) event.counts.pending = Math.max(0, event.counts.pending - 1);
    notify("requests", "events");
  },

  async respondToRequest(requestId, decision, { withJob = false } = {}) {
    await wait(300);
    const r = db.requests.find((x) => x.id === requestId);
    const event = r && eventOf(r.eventId);
    if (!r || !event) throw refuse("no-request");
    if (r.status === decision || (decision === "released" && r.takenBack)) return;
    const removed = r.status === "approved" && (decision === "blocked" || decision === "released");
    const secondThought = r.status === "rejected" && decision === "approved";
    if (!removed && !secondThought && (r.status !== "pending" || decision === "released")) {
      throw refuse("already-answered");
    }
    if (["ended", "cancelled"].includes(deriveEventState(event))) throw refuse("over");
    if (decision === "approved" && blockedBetween(event.hostId, r.userId)) throw refuse("no-request");
    if (decision === "approved" && event.minAge !== null) {
      const { age } = getUser(r.userId);
      if (age === null || age < event.minAge) throw refuse(age === null ? "age-needed" : "too-young");
    }
    const people = 1 + r.plusOnes;
    if (decision === "approved" && people > placesLeft(event)) throw refuse("full", placesLeft(event));
    if (decision === "approved" && withJob) {
      if (!r.job) throw refuse("no-job");
      if (event.jobs[r.job] === undefined || event.jobsTaken.includes(r.job)) throw refuse("job-taken");
    }
    if (r.status === "pending") event.counts.pending = Math.max(0, event.counts.pending - 1);
    r.status = decision === "released" ? "cancelled" : decision;
    r.answeredAt = Date.now();
    if (decision === "released") r.takenBack = true;
    if (removed) removeGuest(event, r);

    const tell = (type: AppNotification["type"], title: string, body: string) =>
      pushNotification({
        userId: r.userId,
        type,
        title,
        body,
        imageUrl: event.coverUrl,
        data: { eventId: r.eventId },
      });
    if (decision === "approved") {
      addGuest(event, r.userId, { plusOnes: r.plusOnes, places: people, job: withJob ? r.job : null });
      r.jobGiven = withJob;
      const opensAt = keyOpensAt(event);
      const address =
        opensAt !== null && opensAt > Date.now()
          ? `The address opens ${fullDate(opensAt, event.timezone)}, once you say you're still coming.`
          : "The address is on its page.";
      tell("requestApproved", "You're in! 🎊", `${event.title} is open to you. ${address}`);
    } else if (decision === "rejected") {
      tell("requestRejected", "No spot this time", `The host couldn't fit you into ${event.title} this time.`);
    } else if (decision === "released") {
      tell(
        "requestRejected",
        "The host took your spot back",
        `The host of ${event.title} didn't hear if you're still coming. Still up for it? Just ask again.`,
      );
    } else if (removed) {
      tell("requestRejected", "You're off the guest list", `The host removed you from ${event.title}.`);
    }
    notify("requests", "members", "events", "chats", "users", "keys", "door", "invites", "games", "meet");
  },

  subscribeEventRequests(eventId, cb) {
    return on("requests", () => {
      cb(
        db.requests
          .filter((r) => r.eventId === eventId)
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((r) => ({ ...r })),
      );
    });
  },

  subscribeMyRequests(userId, cb) {
    return on("requests", () => {
      cb(
        db.requests
          .filter((r) => r.userId === userId)
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((r) => ({ ...r })),
      );
    });
  },

  subscribeMyMembership(eventId, userId, cb) {
    return on("members", () => {
      const mine = db.members.find((m) => m.eventId === eventId && m.userId === userId);
      cb(mine ? { ...mine } : null);
    });
  },

  subscribeMembers(eventId, cb, onError) {
    return on("members", () => {
      const event = eventOf(eventId);
      if (!event || !isInside(event, currentUserId)) {
        onError?.(NO_ACCESS());
        return;
      }
      cb(
        db.members
          .filter((m) => m.eventId === eventId)
          .sort((a, b) => a.joinedAt - b.joinedAt)
          .map((m): EventMember => ({ ...m })),
      );
    });
  },

  async checkIn(eventId, userId) {
    await wait();
    const m = db.members.find((x) => x.id === `${eventId}_${userId}`);
    const event = eventOf(eventId);
    if (!m || !event || m.checkedInAt) return;
    if (deriveEventState(event) !== "live") {
      throw new AppError(copy.errors.checkInOpensWhen);
    }
    m.checkedInAt = Date.now();
    if (m.role === "guest") getUser(userId).stats.attended += 1;
    notify("members", "users");
  },

  // -- chats -----------------------------------------------------------------
  subscribeChats(userId, cb) {
    const iBlocked = (c: Chat) =>
      c.type === "dm" &&
      db.blocks.some((b) => b.byId === userId && c.participantIds.includes(b.userId));
    const send = () =>
      cb(
        db.chats
          .filter((c) => c.participantIds.includes(userId) && !iBlocked(c))
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .map((c) => ({ ...c })),
      );
    const off1 = on("chats", send);
    const off2 = on("blocks", send);
    return () => {
      off1();
      off2();
    };
  },

  subscribeMessages(chatId, count, cb) {
    return on("messages", () => {
      cb(
        db.messages
          .filter((m) => m.chatId === chatId)
          .sort((a, b) => a.createdAt - b.createdAt)
          .slice(-count)
          .map((m) => ({ ...m, reactions: { ...m.reactions } })),
      );
    });
  },

  async sendMessage(senderId, input: SendMessageInput) {
    const sender = getUser(senderId);
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new AppError(copy.errors.thisChatIsntThere);
    if (chat.type === "dm" && blockedBetween(chat.participantIds[0], chat.participantIds[1])) {
      throw new AppError(copy.errors.youCantWriteTo, "forbidden");
    }
    const msg: Message = {
      id: uid(),
      chatId: input.chatId,
      senderId,
      sender: { displayName: sender.displayName, avatarUrl: sender.avatarUrl },
      type: input.type ?? "text",
      text: input.text ?? "",
      mediaUrl: input.mediaUrl ?? null,
      mediaAspectRatio: input.mediaAspectRatio ?? null,
      replyTo: input.replyTo ?? null,
      reactions: {},
      pending: false,
      createdAt: Date.now(),
    };
    db.messages.push(msg);
    chat.lastMessage = {
      text:
        msg.type === "image"
          ? "📷 Photo"
          : msg.type === "video"
            ? "🎥 Video"
            : msg.text,
      senderId,
      type: msg.type,
      at: msg.createdAt,
    };
    chat.updatedAt = msg.createdAt;
    chat.participantIds
      .filter((id) => id !== senderId)
      .forEach((id) => {
        chat.unread[id] = (chat.unread[id] ?? 0) + 1;
      });
    delete chat.typing[senderId];
    notify("messages", "chats");

    // Demo magic: a friendly auto-reply in DMs keeps the chat alive.
    if (chat.type === "dm") {
      const otherId = chat.participantIds.find((id) => id !== senderId);
      if (otherId) scheduleDemoReply(chat.id, otherId);
    }
  },

  async markChatRead(chatId, userId) {
    const chat = db.chats.find((c) => c.id === chatId);
    if (!chat) return;
    chat.unread[userId] = 0;
    chat.readAt[userId] = Date.now();
    notify("chats");
  },

  async setChatMuted(chatId, userId, muted) {
    await wait();
    const chat = db.chats.find((c) => c.id === chatId);
    if (!chat) return;
    chat.mutedBy = [...chat.mutedBy.filter((id) => id !== userId), ...(muted ? [userId] : [])];
    notify("chats");
  },

  async setTyping(chatId, userId, typing) {
    const chat = db.chats.find((c) => c.id === chatId);
    if (!chat) return;
    if (typing) chat.typing[userId] = Date.now();
    else delete chat.typing[userId];
    notify("chats");
  },

  async ensureDmChat(userId, otherUserId) {
    await wait();
    const existing = db.chats.find(
      (c) =>
        c.type === "dm" &&
        c.participantIds.includes(userId) &&
        c.participantIds.includes(otherUserId),
    );
    if (blockedBetween(userId, otherUserId)) throw NO_ACCESS();
    if (existing) return existing.id;
    const me = getUser(userId);
    const other = getUser(otherUserId);
    const chat: Chat = {
      id: `c_dm_${uid()}`,
      type: "dm",
      eventId: null,
      name: null,
      photoUrl: null,
      participantIds: [userId, otherUserId],
      participants: {
        [userId]: faceOf(me),
        [otherUserId]: faceOf(other),
      },
      lastMessage: null,
      unread: {},
      readAt: {},
      typing: {},
      mutedBy: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    db.chats.unshift(chat);
    notify("chats");
    return chat.id;
  },

  async getChat(chatId) {
    await wait(60);
    return db.chats.find((c) => c.id === chatId) ?? null;
  },

  async toggleMessageReaction(chatId, messageId, userId, emoji) {
    const m = db.messages.find(
      (x) => x.chatId === chatId && x.id === messageId,
    );
    if (!m) return;
    const users = m.reactions[emoji] ?? [];
    if (users.includes(userId)) {
      m.reactions[emoji] = users.filter((u) => u !== userId);
      if (m.reactions[emoji].length === 0) delete m.reactions[emoji];
    } else {
      m.reactions[emoji] = [...users, userId];
    }
    notify("messages");
  },

  // -- media -----------------------------------------------------------------
  subscribeEventMedia(eventId, count, cb) {
    return on("media", () => {
      cb(
        db.media
          .filter((m) => m.eventId === eventId)
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, count)
          .map((m) => ({ ...m, likedBy: [...m.likedBy] })),
      );
    });
  },

  async getMedia(mediaId) {
    await wait();
    const m = db.media.find((x) => x.id === mediaId);
    return m ? { ...m } : null;
  },

  async uploadMedia(ownerId, input: UploadMediaInput, options) {
    for (const done of [0.3, 0.6, 1]) {
      await wait(300); // simulate upload
      if (options?.signal?.aborted) throw new AppError(copy.errors.uploadCancelled, "cancelled");
      options?.onProgress?.(done);
    }
    const owner = getUser(ownerId);
    const item: MediaItem = {
      id: uid(),
      eventId: input.eventId,
      ownerId,
      owner: {
        displayName: owner.displayName,
        handle: owner.handle,
        avatarUrl: owner.avatarUrl,
      },
      kind: input.kind,
      url: input.localUri,
      thumbUrl: input.localUri,
      aspectRatio: input.aspectRatio,
      caption: input.caption,
      likeCount: 0,
      commentCount: 0,
      likedBy: [],
      createdAt: Date.now(),
    };
    db.media.unshift(item);
    const event = db.events.find((e) => e.id === input.eventId);
    if (event) event.counts.media += 1;
    notify("media", "events");
    return item.id;
  },

  async deleteMedia(mediaId) {
    await wait();
    const item = db.media.find((m) => m.id === mediaId);
    db.media = db.media.filter((m) => m.id !== mediaId);
    if (item) {
      const event = db.events.find((e) => e.id === item.eventId);
      if (event) event.counts.media = Math.max(0, event.counts.media - 1);
    }
    notify("media", "events");
  },

  async toggleMediaLike(mediaId, userId) {
    const m = db.media.find((x) => x.id === mediaId);
    if (!m) return;
    if (m.likedBy.includes(userId)) {
      m.likedBy = m.likedBy.filter((u) => u !== userId);
      m.likeCount = Math.max(0, m.likeCount - 1);
    } else {
      m.likedBy.push(userId);
      m.likeCount += 1;
      if (m.ownerId !== userId && !blockedBetween(m.ownerId, userId)) {
        const liker = getUser(userId);
        pushNotification({
          userId: m.ownerId,
          type: "mediaLike",
          title: `${liker.displayName} liked your ${m.kind}`,
          body: m.caption ?? "Your photo is getting love.",
          imageUrl: m.thumbUrl,
          data: { mediaId: m.id, eventId: m.eventId },
        });
      }
    }
    notify("media");
  },

  async listMediaComments(mediaId) {
    await wait();
    return db.mediaComments
      .filter((c) => c.mediaId === mediaId)
      .sort((a, b) => a.createdAt - b.createdAt);
  },

  async addMediaComment(mediaId, userId, text) {
    await wait();
    const user = getUser(userId);
    db.mediaComments.push({
      id: uid(),
      mediaId,
      userId,
      user: { displayName: user.displayName, avatarUrl: user.avatarUrl },
      text,
      createdAt: Date.now(),
    });
    const m = db.media.find((x) => x.id === mediaId);
    if (m) {
      m.commentCount += 1;
      if (m.ownerId !== userId && !blockedBetween(m.ownerId, userId)) {
        pushNotification({
          userId: m.ownerId,
          type: "mediaComment",
          title: `${user.displayName} commented`,
          body: text,
          imageUrl: m.thumbUrl,
          data: { mediaId, eventId: m.eventId, byId: userId },
        });
      }
    }
    notify("media");
  },

  // -- stories -----------------------------------------------------------------
  subscribeStories(userId, cb) {
    const send = () =>
      cb(
        db.stories
          .filter((s) => s.expiresAt > Date.now() && !blockedBetween(s.ownerId, userId))
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((s) => ({ ...s, viewedBy: [...s.viewedBy] })),
      );
    const off1 = on("stories", send);
    const off2 = on("blocks", send);
    return () => {
      off1();
      off2();
    };
  },

  async postStory(ownerId, input) {
    await wait(700);
    const owner = getUser(ownerId);
    const event = input.eventId
      ? storyTag(eventOf(input.eventId))
      : null;
    db.stories.unshift({
      id: uid(),
      ownerId,
      owner: {
        displayName: owner.displayName,
        handle: owner.handle,
        avatarUrl: owner.avatarUrl,
      },
      eventId: event?.id ?? null,
      eventTitle: event?.title ?? null,
      kind: input.kind,
      url: input.localUri,
      expiresAt: Date.now() + 24 * 3600_000,
      viewedBy: [],
      createdAt: Date.now(),
    });
    notify("stories");
  },

  async markStoryViewed(storyId, userId) {
    const s = db.stories.find((x) => x.id === storyId);
    if (s && !s.viewedBy.includes(userId)) {
      s.viewedBy.push(userId);
      notify("stories");
    }
  },

  async deleteStory(storyId, userId) {
    const idx = db.stories.findIndex((x) => x.id === storyId);
    if (idx < 0) return;
    if (db.stories[idx].ownerId !== userId) {
      throw new AppError(copy.errors.youCanOnlyRemove);
    }
    db.stories.splice(idx, 1);
    notify("stories");
  },

  // -- social -----------------------------------------------------------------
  subscribeFriendships(userId, cb) {
    return on("friendships", () => {
      cb(
        db.friendships
          .filter((f) => f.userIds.includes(userId))
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((f) => ({ ...f })),
      );
    });
  },

  async sendFriendRequest(fromId, toId) {
    await wait();
    const [low, high] = [fromId, toId].sort() as [string, string];
    const id = `${low}_${high}`;
    if (db.friendships.some((f) => f.id === id)) return;
    if (blockedBetween(fromId, toId)) throw NO_ACCESS();
    const from = getUser(fromId);
    const to = getUser(toId);
    if (!to.settings.allowFriendRequests) {
      throw new AppError(copy.errors.isntTakingFriendRequests(to.displayName));
    }
    db.friendships.push({
      id,
      userIds: [low, high],
      requestedBy: fromId,
      status: "pending",
      users: {
        [fromId]: {
          displayName: from.displayName,
          handle: from.handle,
          avatarUrl: from.avatarUrl,
        },
        [toId]: {
          displayName: to.displayName,
          handle: to.handle,
          avatarUrl: to.avatarUrl,
        },
      },
      createdAt: Date.now(),
      acceptedAt: null,
    });
    pushNotification({
      userId: toId,
      type: "friendRequest",
      title: `${from.displayName} wants to be friends`,
      body: "Say yes or no, here or in Friends.",
      imageUrl: from.avatarUrl,
      data: { userId: fromId },
    });
    notify("friendships");
  },

  async respondFriendRequest(friendshipId, accept) {
    await wait();
    const f = db.friendships.find((x) => x.id === friendshipId);
    if (!f) return;
    if (accept) {
      f.status = "accepted";
      f.acceptedAt = Date.now();
      const accepter = f.userIds.find((id) => id !== f.requestedBy)!;
      const accepterUser = getUser(accepter);
      getUser(f.requestedBy).stats.followers += 1;
      accepterUser.stats.followers += 1;
      pushNotification({
        userId: f.requestedBy,
        type: "friendAccepted",
        title: `${accepterUser.displayName} said yes`,
        body: `You are friends now.`,
        imageUrl: accepterUser.avatarUrl,
        data: { userId: accepter },
      });
    } else {
      db.friendships = db.friendships.filter((x) => x.id !== friendshipId);
    }
    notify("friendships", "users");
  },

  async removeFriend(friendshipId) {
    await wait();
    db.friendships = db.friendships.filter((x) => x.id !== friendshipId);
    notify("friendships");
  },

  subscribeBlocked(userId, cb) {
    return on("blocks", () => {
      cb(
        db.blocks
          .filter((b) => b.byId === userId)
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((b) => ({ userId: b.userId, ...userSnap(getUser(b.userId)), blockedAt: b.createdAt })),
      );
    });
  },

  async blockUser(userId, otherId) {
    await wait(300);
    const id = `${userId}_${otherId}`;
    if (db.blocks.some((b) => b.id === id)) return;
    db.blocks.push({ id, byId: userId, userId: otherId, createdAt: Date.now() });
    db.friendships = db.friendships.filter(
      (f) => !(f.userIds.includes(userId) && f.userIds.includes(otherId)),
    );
    // Neither is waiting for the other anymore, and they come off my guest lists. What is over stays as it was.
    db.requests.forEach((r) => {
      const between =
        (r.hostId === userId && r.userId === otherId) || (r.hostId === otherId && r.userId === userId);
      if (r.status === "approved" && r.hostId === userId && between) {
        const party = eventOf(r.eventId);
        if (!party || ["ended", "cancelled"].includes(deriveEventState(party))) return;
        r.status = "blocked";
        r.answeredAt = Date.now();
        removeGuest(party, r);
        return;
      }
      if (!between || r.status !== "pending") return;
      r.status = r.hostId === userId ? "rejected" : "cancelled";
      r.answeredAt = Date.now();
      const event = eventOf(r.eventId);
      if (event) event.counts.pending = Math.max(0, event.counts.pending - 1);
    });
    db.notifications = db.notifications.filter(
      (n) => !(n.userId === userId && (n.data.userId === otherId || n.data.byId === otherId)),
    );
    notify("blocks", "friendships", "requests", "events", "notifications", "members", "chats", "door", "games");
  },

  async unblockUser(userId, otherId) {
    await wait(300);
    db.blocks = db.blocks.filter((b) => b.id !== `${userId}_${otherId}`);
    notify("blocks", "events");
  },

  // -- notifications ---------------------------------------------------------
  subscribeNotifications(userId, cb) {
    return on("notifications", () => {
      cb(
        db.notifications
          .filter((n) => n.userId === userId)
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((n) => ({ ...n })),
      );
    });
  },

  async markNotificationRead(notificationId) {
    const n = db.notifications.find((x) => x.id === notificationId);
    if (n && !n.read) {
      n.read = true;
      notify("notifications");
    }
  },

  async markAllNotificationsRead(userId) {
    let changed = false;
    db.notifications.forEach((n) => {
      if (n.userId === userId && !n.read) {
        n.read = true;
        changed = true;
      }
    });
    if (changed) notify("notifications");
  },

  // -- live extras --------------------------------------------------------------
  subscribeAnnouncements(eventId, cb) {
    return on("announcements", () => {
      cb(
        db.announcements
          .filter((a) => a.eventId === eventId)
          .sort(
            (a, b) =>
              Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt,
          ),
      );
    });
  },

  async postAnnouncement(eventId, hostId, text, pinned) {
    await wait();
    db.announcements.unshift({
      id: uid(),
      eventId,
      hostId,
      text,
      pinned,
      createdAt: Date.now(),
    });
    const event = db.events.find((e) => e.id === eventId);
    if (event) {
      db.members
        .filter((m) => m.eventId === eventId && m.userId !== hostId)
        .forEach((m) =>
          pushNotification({
            userId: m.userId,
            type: "announcement",
            title: `📢 ${event.title}`,
            body: text,
            imageUrl: event.coverUrl,
            data: { eventId },
          }),
        );
    }
    notify("announcements");
  },

  subscribeLiveReactions(eventId, cb) {
    if (!reactionListeners.has(eventId)) {
      reactionListeners.set(eventId, new Set());
    }
    reactionListeners.get(eventId)!.add(cb);
    return () => reactionListeners.get(eventId)?.delete(cb);
  },

  async sendLiveReaction(eventId, userId, emoji) {
    const reaction: LiveReaction = {
      id: uid(),
      eventId,
      userId,
      emoji,
      createdAt: Date.now(),
    };
    reactionListeners.get(eventId)?.forEach((fn) => fn(reaction));
  },

  subscribePolls(eventId, cb) {
    return on("polls", () => {
      cb(
        db.polls
          .filter((p) => p.eventId === eventId)
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((p) => ({ ...p, votedBy: { ...p.votedBy } })),
      );
    });
  },

  async createPoll(eventId, userId, question, options) {
    await wait();
    db.polls.unshift({
      id: uid(),
      eventId,
      createdBy: userId,
      question,
      options: options.map((label, i) => ({
        id: `o${i}`,
        label,
        votes: 0,
      })),
      votedBy: {},
      closesAt: null,
      createdAt: Date.now(),
    });
    notify("polls");
  },

  async votePoll(_eventId, pollId, userId, optionId) {
    const p = db.polls.find((x) => x.id === pollId);
    if (!p) return;
    const prev = p.votedBy[userId];
    if (prev === optionId) return;
    if (prev) {
      const prevOpt = p.options.find((o) => o.id === prev);
      if (prevOpt) prevOpt.votes = Math.max(0, prevOpt.votes - 1);
    }
    const opt = p.options.find((o) => o.id === optionId);
    if (opt) {
      opt.votes += 1;
      p.votedBy[userId] = optionId;
    }
    notify("polls");
  },

  // -- safety -----------------------------------------------------------------
  async submitReport() {
    await wait(400);
    // Reports go straight to the moderation queue in production.
  },
};

// ---------------------------------------------------------------------------
// Demo auto-replies
// ---------------------------------------------------------------------------

const DEMO_REPLIES = [
  "haha yes 😂",
  "Say less. I'm in.",
  "omg wait really?",
  "send pics or it didn't happen 📸",
  "on my way in 20 🏃",
  "this is going to be legendary",
  "🔥🔥🔥",
  "ok but who's bringing the ice",
];

function scheduleDemoReply(chatId: string, senderId: string) {
  const typingDelay = 1200 + Math.random() * 800;
  const replyDelay = typingDelay + 1500 + Math.random() * 1200;
  const open = db.chats.find((c) => c.id === chatId);
  const sender = db.users.find((u) => u.id === senderId);
  const reader = open?.participantIds.find((id) => id !== senderId);
  // One for each chat, until it is opened.
  if (open && sender && reader && !open.unread[reader] && !open.mutedBy.includes(reader) && !blockedBetween(senderId, reader)) {
    demoPing(db, currentUserId, {
      key: `chat:${chatId}`,
      at: Date.now() + replyDelay,
      userId: reader,
      kind: "messages",
      ...messageFrom(sender.displayName),
      data: { chatId },
    });
  }
  setTimeout(() => {
    const chat = db.chats.find((c) => c.id === chatId);
    if (!chat || blockedBetween(chat.participantIds[0], chat.participantIds[1])) return;
    chat.typing[senderId] = Date.now();
    notify("chats");
  }, typingDelay);
  setTimeout(() => {
    const chat = db.chats.find((c) => c.id === chatId);
    if (!chat || blockedBetween(chat.participantIds[0], chat.participantIds[1])) return;
    const sender = db.users.find((u) => u.id === senderId);
    if (!sender) return;
    delete chat.typing[senderId];
    const text =
      DEMO_REPLIES[Math.floor(Math.random() * DEMO_REPLIES.length)];
    const msg: Message = {
      id: uid(),
      chatId,
      senderId,
      sender: { displayName: sender.displayName, avatarUrl: sender.avatarUrl },
      type: "text",
      text,
      mediaUrl: null,
      mediaAspectRatio: null,
      replyTo: null,
      reactions: {},
      pending: false,
      createdAt: Date.now(),
    };
    db.messages.push(msg);
    chat.lastMessage = { text, senderId, type: "text", at: msg.createdAt };
    chat.updatedAt = msg.createdAt;
    chat.participantIds
      .filter((id) => id !== senderId)
      .forEach((id) => {
        chat.unread[id] = (chat.unread[id] ?? 0) + 1;
      });
    notify("messages", "chats");
  }, replyDelay);
}
