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
  EventAnnouncement,
  EventMember,
  EventPoll,
  EventRequest,
  Friendship,
  LiveReaction,
  MediaComment,
  MediaItem,
  Message,
  Story,
  TipsyEvent,
  UserProfile,
} from "@/types/models";
import { distanceKm, approximateLocation } from "@/utils/geo";
import { deriveEventState } from "@/utils/eventState";
import { handleFromName } from "@/utils/format";
import { storage, StorageKeys } from "@/services/storage";
import type {
  CreateEventInput,
  DiscoveryFilters,
  SendMessageInput,
  SignUpInput,
  TipsyApi,
  Unsubscribe,
  UploadMediaInput,
} from "./types";
import {
  DEMO_USER_ID,
  seedAnnouncements,
  seedChats,
  seedEvents,
  seedFriendships,
  seedMedia,
  seedMediaComments,
  seedMembers,
  seedMessages,
  seedNotifications,
  seedPolls,
  seedRequests,
  seedStories,
  seedUsers,
} from "./seed";

interface Db {
  users: UserProfile[];
  events: TipsyEvent[];
  requests: EventRequest[];
  members: EventMember[];
  chats: Chat[];
  messages: Message[];
  media: MediaItem[];
  mediaComments: MediaComment[];
  stories: Story[];
  friendships: Friendship[];
  notifications: AppNotification[];
  announcements: EventAnnouncement[];
  polls: EventPoll[];
}

const LATENCY_MS = 140;
const wait = (ms = LATENCY_MS) => new Promise((r) => setTimeout(r, ms));
const uid = () => `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

// ---------------------------------------------------------------------------
// Database + pub/sub
// ---------------------------------------------------------------------------

const freshDb = (): Db => ({
  users: seedUsers,
  events: seedEvents,
  requests: seedRequests,
  members: seedMembers,
  chats: seedChats,
  messages: seedMessages,
  media: seedMedia,
  mediaComments: seedMediaComments,
  stories: seedStories,
  friendships: seedFriendships,
  notifications: seedNotifications,
  announcements: seedAnnouncements,
  polls: seedPolls,
});

let db: Db = freshDb();
let persistTimer: ReturnType<typeof setTimeout> | null = null;

export function loadDemoDb() {
  const saved = storage.getObject<Db & { __v?: number }>(StorageKeys.mockDb);
  // Reseed when the stored copy is stale (older than 3 days) so demo events
  // keep looking "upcoming"/"live" instead of all drifting into the past.
  const newest = saved?.events?.reduce((m, e) => Math.max(m, e.startsAt), 0) ?? 0;
  if (saved && newest > Date.now() - 12 * 3600_000) {
    db = { ...freshDb(), ...saved };
  } else {
    db = freshDb();
  }
}

const persist = () => {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    storage.setObject(StorageKeys.mockDb, db);
  }, 400);
};

type Topic =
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
  | "users";

const listeners = new Map<Topic, Set<() => void>>();

const notify = (...topics: Topic[]) => {
  for (const t of topics) {
    listeners.get(t)?.forEach((fn) => fn());
  }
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

let currentUserId: string | null =
  storage.getString(StorageKeys.authUser) ?? null;
const authListeners = new Set<(id: string | null) => void>();

const setSession = (id: string | null) => {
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

const getUser = (id: string): UserProfile => {
  const u = db.users.find((x) => x.id === id);
  if (!u) throw new Error(`User ${id} not found`);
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

/** Strips exact location for viewers who aren't approved (mirrors rules). */
const redactEvent = (event: TipsyEvent, viewerId: string | null): TipsyEvent => {
  if (!event.location.hiddenUntilApproved) return event;
  const isHost =
    viewerId != null &&
    (event.hostId === viewerId || event.coHostIds.includes(viewerId));
  const isApproved =
    viewerId != null &&
    db.members.some((m) => m.eventId === event.id && m.userId === viewerId);
  if (isHost || isApproved) return event;
  return {
    ...event,
    location: { ...event.location, exact: null, address: null },
  };
};

// ---------------------------------------------------------------------------
// API implementation
// ---------------------------------------------------------------------------

export const demoApi: TipsyApi = {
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
    setSession(byEmail?.id ?? DEMO_USER_ID);
    return currentUserId!;
  },

  async signUp(input: SignUpInput) {
    await wait(500);
    const id = `u_${uid()}`;
    const profile: UserProfile = {
      id,
      handle: input.handle || handleFromName(input.displayName),
      displayName: input.displayName,
      bio: "",
      avatarUrl: null,
      coverUrl: null,
      role: input.role,
      age: input.age,
      interests: input.interests,
      socialLinks: {},
      isVerified: false,
      stats: {
        hosted: 0,
        attended: 0,
        followers: 0,
        following: 0,
        rating: 0,
        ratingCount: 0,
      },
      lastLocation: null,
      settings: {
        discoverable: true,
        showDistance: true,
        allowFriendRequests: true,
        pushEnabled: true,
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    db.users.push(profile);
    notify("users");
    setSession(id);
    return id;
  },

  async signOut() {
    await wait(200);
    setSession(null);
  },

  async signInAsDemo() {
    await wait(350);
    setSession(DEMO_USER_ID);
    return DEMO_USER_ID;
  },

  // -- users ------------------------------------------------------------------
  async getProfile(userId) {
    await wait();
    return db.users.find((u) => u.id === userId) ?? null;
  },

  subscribeProfile(userId, cb) {
    return on("users", () => {
      cb(db.users.find((u) => u.id === userId) ?? null);
    });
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
    notify("users", "events");
  },

  async searchUsers(query) {
    await wait();
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return db.users
      .filter(
        (u) =>
          u.displayName.toLowerCase().includes(q) ||
          u.handle.toLowerCase().includes(q),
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
  async listDiscoveryEvents(center, filters) {
    await wait(250);
    let events = db.events.filter((e) => {
      const state = deriveEventState(e);
      if (state === "ended" || state === "cancelled") return false;
      if (e.status === "draft") return false;
      // invite-only events stay off discovery feeds
      if (e.visibility === "inviteOnly" && e.hostId !== currentUserId) {
        return false;
      }
      return true;
    });

    if (filters.categories?.length) {
      events = events.filter((e) => filters.categories!.includes(e.category));
    }
    if (filters.music?.length) {
      events = events.filter((e) =>
        e.music.some((m) => filters.music!.includes(m)),
      );
    }
    if (filters.visibility && filters.visibility !== "all") {
      events = events.filter((e) => e.visibility === filters.visibility);
    }
    if (filters.freeOnly) {
      events = events.filter((e) => e.entry.type === "free");
    }
    if (filters.from) {
      events = events.filter((e) => e.endsAt >= filters.from!);
    }
    if (filters.to) {
      events = events.filter((e) => e.startsAt <= filters.to!);
    }
    if (filters.query) {
      const q = filters.query.toLowerCase();
      events = events.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.tags.some((t) => t.toLowerCase().includes(q)) ||
          e.location.city.toLowerCase().includes(q),
      );
    }
    if (filters.friendsAttending && currentUserId) {
      const friendIds = new Set(
        db.friendships
          .filter(
            (f) =>
              f.status === "accepted" && f.userIds.includes(currentUserId!),
          )
          .flatMap((f) => f.userIds)
          .filter((id) => id !== currentUserId),
      );
      events = events.filter((e) =>
        db.members.some(
          (m) => m.eventId === e.id && friendIds.has(m.userId),
        ),
      );
    }
    if (center && filters.maxDistanceKm && filters.maxDistanceKm > 0) {
      events = events.filter(
        (e) =>
          distanceKm(center, e.location.approx) <= filters.maxDistanceKm!,
      );
    }

    events.sort((a, b) => {
      const stateOrder = (e: TipsyEvent) =>
        deriveEventState(e) === "live" ? 0 : 1;
      return stateOrder(a) - stateOrder(b) || a.startsAt - b.startsAt;
    });

    return events.map((e) => redactEvent(e, currentUserId));
  },

  async listFeaturedEvents(center) {
    await wait(200);
    const events = db.events
      .filter((e) => {
        const s = deriveEventState(e);
        return e.isFeatured && s !== "ended" && s !== "cancelled";
      })
      .sort((a, b) => a.startsAt - b.startsAt);
    void center;
    return events.map((e) => redactEvent(e, currentUserId));
  },

  async getEvent(eventId) {
    await wait();
    const e = db.events.find((x) => x.id === eventId);
    return e ? redactEvent(e, currentUserId) : null;
  },

  subscribeEvent(eventId, cb) {
    const off1 = on("events", () => {
      const e = db.events.find((x) => x.id === eventId);
      cb(e ? redactEvent(e, currentUserId) : null);
    });
    // membership changes affect redaction
    const off2 = on("members", () => {
      const e = db.events.find((x) => x.id === eventId);
      cb(e ? redactEvent(e, currentUserId) : null);
    });
    return () => {
      off1();
      off2();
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
      gallery: [],
      startsAt: input.startsAt,
      endsAt: input.endsAt,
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
        exact: input.exactLocation,
        address: input.address,
        postalCode: input.postalCode || null,
        approx: approximateLocation(input.exactLocation, id, input.areaLabel),
        city: input.city,
        hiddenUntilApproved: input.hiddenUntilApproved,
      },
      coHostIds: [],
      tags: input.tags,
      isFeatured: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    db.events.unshift(event);
    db.members.push({
      id: `${id}_${hostId}`,
      eventId: id,
      userId: hostId,
      role: "host",
      user: userSnap(host),
      checkedInAt: null,
      joinedAt: Date.now(),
    });
    // event group chat
    db.chats.unshift({
      id: `c_event_${id}`,
      type: "event",
      eventId: id,
      name: input.title,
      photoUrl: input.coverUrl,
      participantIds: [hostId],
      participants: { [hostId]: userSnap(host) },
      lastMessage: null,
      unread: {},
      typing: {},
      mutedBy: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    host.stats.hosted += 1;
    notify("events", "members", "chats", "users");
    return id;
  },

  async updateEvent(eventId, patch) {
    await wait(300);
    const e = db.events.find((x) => x.id === eventId);
    if (!e) throw new Error("Event not found");
    const { exactLocation, address, city, areaLabel, hiddenUntilApproved, status, ...rest } =
      patch;
    Object.assign(e, rest, { updatedAt: Date.now() });
    if (status) e.status = status;
    if (exactLocation) {
      e.location.exact = exactLocation;
      e.location.approx = approximateLocation(
        exactLocation,
        eventId,
        areaLabel ?? e.location.approx.areaLabel,
      );
    }
    if (address !== undefined) e.location.address = address;
    if (city !== undefined && city) e.location.city = city;
    if (hiddenUntilApproved !== undefined) {
      e.location.hiddenUntilApproved = hiddenUntilApproved;
    }
    notify("events");
  },

  async cancelEvent(eventId) {
    await wait(300);
    const e = db.events.find((x) => x.id === eventId);
    if (!e) return;
    e.status = "cancelled";
    e.updatedAt = Date.now();
    // notify approved members
    db.members
      .filter((m) => m.eventId === eventId && m.userId !== e.hostId)
      .forEach((m) => {
        pushNotification({
          userId: m.userId,
          type: "eventCancelled",
          title: "Event cancelled",
          body: `${e.title} was cancelled by the host.`,
          imageUrl: e.coverUrl,
          data: { eventId },
        });
      });
    notify("events");
  },

  async listEventsHostedBy(userId) {
    await wait();
    return db.events
      .filter((e) => e.hostId === userId && e.status !== "draft")
      .sort((a, b) => b.startsAt - a.startsAt);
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
      .map((e) => redactEvent(e, userId));
  },

  // -- requests ------------------------------------------------------------------
  async requestToJoin(eventId, userId, message, plusOnes) {
    await wait(300);
    const event = db.events.find((e) => e.id === eventId);
    if (!event) throw new Error("Event not found");
    const user = getUser(userId);
    const id = `${eventId}_${userId}`;
    const existing = db.requests.find((r) => r.id === id);
    if (existing && existing.status === "pending") return;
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
    };
    if (existing) Object.assign(existing, request);
    else db.requests.push(request);
    event.counts.pending += 1;
    pushNotification({
      userId: event.hostId,
      type: "newRequest",
      title: "New join request",
      body: `${user.displayName} wants to join ${event.title}${plusOnes ? ` (+${plusOnes})` : ""}.`,
      imageUrl: user.avatarUrl,
      data: { eventId, requestId: id },
    });
    notify("requests", "events");
  },

  async cancelJoinRequest(eventId, userId) {
    await wait();
    const r = db.requests.find((x) => x.id === `${eventId}_${userId}`);
    if (!r || r.status !== "pending") return;
    r.status = "cancelled";
    const event = db.events.find((e) => e.id === eventId);
    if (event) event.counts.pending = Math.max(0, event.counts.pending - 1);
    notify("requests", "events");
  },

  async respondToRequest(requestId, decision) {
    await wait(300);
    const r = db.requests.find((x) => x.id === requestId);
    if (!r) throw new Error("Request not found");
    const event = db.events.find((e) => e.id === r.eventId);
    if (!event) throw new Error("Event not found");
    r.status = decision;
    r.answeredAt = Date.now();
    event.counts.pending = Math.max(0, event.counts.pending - 1);

    if (decision === "approved") {
      event.counts.approved += 1 + r.plusOnes;
      const user = getUser(r.userId);
      db.members.push({
        id: `${r.eventId}_${r.userId}`,
        eventId: r.eventId,
        userId: r.userId,
        role: "guest",
        user: userSnap(user),
        checkedInAt: null,
        joinedAt: Date.now(),
      });
      // add to event chat
      const chat = db.chats.find((c) => c.eventId === r.eventId);
      if (chat && !chat.participantIds.includes(r.userId)) {
        chat.participantIds.push(r.userId);
        chat.participants[r.userId] = userSnap(user);
      }
      user.stats.attended += 1;
      pushNotification({
        userId: r.userId,
        type: "requestApproved",
        title: "You're in! 🎊",
        body: `Your request for ${event.title} was approved. Address unlocked.`,
        imageUrl: event.coverUrl,
        data: { eventId: r.eventId },
      });
    } else if (decision === "rejected") {
      pushNotification({
        userId: r.userId,
        type: "requestRejected",
        title: "Request declined",
        body: `The host couldn't fit you into ${event.title} this time.`,
        imageUrl: event.coverUrl,
        data: { eventId: r.eventId },
      });
    }
    notify("requests", "members", "events", "chats", "users");
  },

  subscribeEventRequests(eventId, cb) {
    return on("requests", () => {
      cb(
        db.requests
          .filter((r) => r.eventId === eventId)
          .sort((a, b) => b.createdAt - a.createdAt),
      );
    });
  },

  subscribeMyRequests(userId, cb) {
    return on("requests", () => {
      cb(
        db.requests
          .filter((r) => r.userId === userId)
          .sort((a, b) => b.createdAt - a.createdAt),
      );
    });
  },

  subscribeMembers(eventId, cb) {
    return on("members", () => {
      cb(
        db.members
          .filter((m) => m.eventId === eventId)
          .sort((a, b) => a.joinedAt - b.joinedAt),
      );
    });
  },

  async checkIn(eventId, userId) {
    await wait();
    const m = db.members.find((x) => x.id === `${eventId}_${userId}`);
    if (m && !m.checkedInAt) {
      m.checkedInAt = Date.now();
      notify("members");
    }
  },

  // -- chats -----------------------------------------------------------------
  subscribeChats(userId, cb) {
    return on("chats", () => {
      cb(
        db.chats
          .filter((c) => c.participantIds.includes(userId))
          .sort((a, b) => b.updatedAt - a.updatedAt),
      );
    });
  },

  subscribeMessages(chatId, cb) {
    return on("messages", () => {
      cb(
        db.messages
          .filter((m) => m.chatId === chatId)
          .sort((a, b) => a.createdAt - b.createdAt),
      );
    });
  },

  async sendMessage(senderId, input: SendMessageInput) {
    const sender = getUser(senderId);
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found");
    const msg: Message = {
      id: uid(),
      chatId: input.chatId,
      senderId,
      sender: { displayName: sender.displayName, avatarUrl: sender.avatarUrl },
      type: input.type ?? "text",
      text: input.text,
      mediaUrl: input.mediaUrl ?? null,
      mediaAspectRatio: input.mediaAspectRatio ?? null,
      replyTo: input.replyTo ?? null,
      reactions: {},
      readBy: [senderId],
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
    if ((chat.unread[userId] ?? 0) === 0) return;
    chat.unread[userId] = 0;
    db.messages
      .filter((m) => m.chatId === chatId && !m.readBy.includes(userId))
      .forEach((m) => m.readBy.push(userId));
    notify("chats", "messages");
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
        [userId]: userSnap(me),
        [otherUserId]: userSnap(other),
      },
      lastMessage: null,
      unread: {},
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
  subscribeEventMedia(eventId, cb) {
    return on("media", () => {
      cb(
        db.media
          .filter((m) => m.eventId === eventId)
          .sort((a, b) => b.createdAt - a.createdAt),
      );
    });
  },

  async uploadMedia(ownerId, input: UploadMediaInput) {
    await wait(900); // simulate upload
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
      if (m.ownerId !== userId) {
        const liker = getUser(userId);
        pushNotification({
          userId: m.ownerId,
          type: "mediaLike",
          title: `${liker.displayName} liked your ${m.kind}`,
          body: m.caption ?? "Your event memory is getting love.",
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
      if (m.ownerId !== userId) {
        pushNotification({
          userId: m.ownerId,
          type: "mediaComment",
          title: `${user.displayName} commented`,
          body: text,
          imageUrl: m.thumbUrl,
          data: { mediaId, eventId: m.eventId },
        });
      }
    }
    notify("media");
  },

  // -- stories -----------------------------------------------------------------
  subscribeStories(userId, cb) {
    void userId;
    return on("stories", () => {
      cb(
        db.stories
          .filter((s) => s.expiresAt > Date.now())
          .sort((a, b) => b.createdAt - a.createdAt),
      );
    });
  },

  async postStory(ownerId, input) {
    await wait(700);
    const owner = getUser(ownerId);
    const event = input.eventId
      ? db.events.find((e) => e.id === input.eventId)
      : null;
    db.stories.unshift({
      id: uid(),
      ownerId,
      owner: {
        displayName: owner.displayName,
        handle: owner.handle,
        avatarUrl: owner.avatarUrl,
      },
      eventId: input.eventId,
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
      throw new Error("You can only remove your own stories");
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
          .sort((a, b) => b.createdAt - a.createdAt),
      );
    });
  },

  async sendFriendRequest(fromId, toId) {
    await wait();
    const [low, high] = [fromId, toId].sort() as [string, string];
    const id = `${low}_${high}`;
    if (db.friendships.some((f) => f.id === id)) return;
    const from = getUser(fromId);
    const to = getUser(toId);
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
      title: "Friend request",
      body: `${from.displayName} wants to be friends.`,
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
        title: "Friend request accepted",
        body: `You and ${accepterUser.displayName} are now friends.`,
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

  // -- notifications ---------------------------------------------------------
  subscribeNotifications(userId, cb) {
    return on("notifications", () => {
      cb(
        db.notifications
          .filter((n) => n.userId === userId)
          .sort((a, b) => b.createdAt - a.createdAt),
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
          .sort((a, b) => b.createdAt - a.createdAt),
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
  setTimeout(() => {
    const chat = db.chats.find((c) => c.id === chatId);
    if (!chat) return;
    chat.typing[senderId] = Date.now();
    notify("chats");
  }, typingDelay);
  setTimeout(() => {
    const chat = db.chats.find((c) => c.id === chatId);
    if (!chat) return;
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
      readBy: [senderId],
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
