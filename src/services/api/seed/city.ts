/**
 * Building blocks for the demo city. Every record is made by one of these
 * helpers, so ids, copied names and counters always agree with each other.
 */
import type {
  AppNotification,
  Chat,
  DoorAlert,
  DoorTeam,
  Ending,
  Game,
  GameAnswer,
  EntryInfo,
  EventAnnouncement,
  EventMember,
  EventPoll,
  EventRequest,
  Farewell,
  FarewellNote,
  Friendship,
  GeoPointLite,
  GuestKey,
  GuestRecord,
  HostReview,
  Invite,
  MediaComment,
  MediaItem,
  Message,
  NeighbourNote,
  NeighbourSignal,
  PingSettings,
  Ring,
  SongVote,
  Story,
  TipsyEvent,
  UserProfile,
} from "@/types/models";
import { approximateLocation } from "@/utils/geo";
import type { Meet, MeetRoom } from "@/utils/meetRoom";

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

export const DEMO_USER_ID = "u_me";
/** Has an account but no profile: `halfway@tipsy.demo`, whose sign-up was cut off. */
export const HALFWAY_USER_ID = "u_halfway";
export const ME = DEMO_USER_ID;

/** Everything the demo backend stores. */
export interface DemoDb {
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
  blocks: Block[];
  // Rows that belong to a party carry `${eventId}_${userId}` or the party's own id.
  keys: OfParty<GuestKey>[];
  entries: Row<EntryInfo>[];
  doors: Row<DoorTeam>[];
  rings: OfParty<Ring>[];
  doorAlerts: OfParty<DoorAlert>[];
  invites: Row<Invite>[];
  endings: Row<Ending>[];
  songVotes: OfParty<SongVote>[];
  games: Row<Game>[];
  gameAnswers: OfParty<GameAnswer>[];
  /** Who meets whom at a party. Only the server sees this one; people see `meets`. */
  rooms: Row<MeetRoom>[];
  meets: OfParty<Meet>[];
  reviews: OfParty<HostReview & { userId: string }>[];
  /** Parties somebody was at before the demo city, by user id. Only the demo has these. */
  records: Row<GuestRecord>[];
  farewells: OfParty<Farewell & { userId: string }>[];
  farewellNotes: OfParty<FarewellNote>[];
  liftNotes: OfParty<NeighbourNote>[];
  signals: (NeighbourSignal & { token: string })[];
  pings: Row<PingSettings & { tokens: string[] }>[];
  /** Requests a demo host is about to look at and answer, and when. Only the demo has these. */
  answers: Row<{ looksAt: number; at: number }>[];
}

type Row<T> = T & { id: string };
type OfParty<T> = Row<T> & { eventId: string };

/** `userId` can't reach `byId` anymore, and the other way round. */
export interface Block {
  id: string; // `${byId}_${userId}`
  byId: string;
  userId: string;
  createdAt: number;
}

export const photo = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?q=80&w=${w}&auto=format&fit=crop`;

/** Checked 2026-12-29. Numbers 2, 4, 37, 42 and 46 show children: don't use them. */
export const face = (n: number) => `https://i.pravatar.cc/300?img=${n}`;

/** CC0 clip hosted by MDN. */
export const CLIP =
  "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

/** Party photos for walls and albums. All loaded on 2026-12-29. */
export const SHOTS = [
  "1533174072545-7a4b6ad7a6c3",
  "1470229722913-7c0e2dbbafd3",
  "1514525253161-7a46d19cd819",
  "1516450360452-9312f5e86fc7",
  "1492684223066-81342ee5ff30",
  "1574391884720-bbc3740c59d1",
  "1501281668745-f7f57925c3b4",
  "1429962714451-bb934ecdc4ec",
  "1459749411175-04bf5292ceea",
  "1493225457124-a3eb161ffa5f",
  "1530103862676-de8c9debad1d",
  "1527529482837-4698179dc6ce",
  "1496337589254-7e19d01cec44",
  "1467810563316-b5476525c0f9",
  "1524368535928-5b5e00ddc76b",
  "1540039155733-5bb30b53aa14",
  "1543007630-9710e4a00a20",
  "1470337458703-46ad1756a187",
  "1514362545857-3bc16c4c7d1b",
  "1551024709-8f23befc6f87",
  "1504196606672-aef5c9cefc92",
  "1517457373958-b7bdd4587205",
  "1528605248644-14dd04022da1",
  "1529156069898-49953e39b3ac",
  "1522158637959-30385a09e0da",
  "1504674900247-0877df9cc836",
  "1566417713940-fe7c737a9ef2",
  "1572116469696-31de0f17cc34",
  "1485872299829-c673f5194813",
  "1508700115892-45ecd05ae2ad",
  "1523301343968-6a6ebf63c672",
  "1513151233558-d860c5398176",
  "1482575832494-771f74bf6857",
  "1532635241-17e820acc59f",
  "1556035511-3168381ea4d4",
  "1545128485-c400e7702796",
];

export const pick = <T>(list: readonly T[], i: number): T =>
  list[((i % list.length) + list.length) % list.length];

/** Random numbers that are the same at every start, so the demo's circles stay put. */
const dice = (seed: string) => {
  let state = [...seed].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return () => (state = (state * 1_103_515_245 + 12_345) >>> 0) / 2 ** 32;
};

/** A request with nothing but a message, and nothing that happened to it since. */
export const NOTHING_EXTRA = {
  guests: [],
  guestsOldEnough: null,
  job: null,
  jobGiven: false,
  seenAt: null,
  byKey: false,
  invitedBy: null,
  takenBack: false,
  left: false,
} satisfies Partial<EventRequest>;

export type PartyInput = Partial<Omit<TipsyEvent, "location" | "counts">> & {
  title: string;
  startsAt: number;
  endsAt: number;
  exact: GeoPointLite;
  address: string;
  areaLabel: string;
  city?: string;
  /** Everyone can see the address. */
  openAddress?: boolean;
};

export class City {
  readonly db: DemoDb = {
    users: [],
    events: [],
    requests: [],
    members: [],
    chats: [],
    messages: [],
    media: [],
    mediaComments: [],
    stories: [],
    friendships: [],
    notifications: [],
    announcements: [],
    polls: [],
    blocks: [],
    keys: [],
    entries: [],
    doors: [],
    rings: [],
    doorAlerts: [],
    invites: [],
    endings: [],
    songVotes: [],
    games: [],
    gameAnswers: [],
    rooms: [],
    meets: [],
    reviews: [],
    records: [],
    farewells: [],
    farewellNotes: [],
    liftNotes: [],
    signals: [],
    pings: [],
    answers: [],
  };

  private people = new Map<string, UserProfile>();
  private parties = new Map<string, TipsyEvent>();
  private seq = 0;

  constructor(readonly now: number) {}

  /** `day` days from today at a clock time, e.g. at(1, 21.5) is tomorrow 21:30. */
  at(day: number, hour: number): number {
    const d = new Date(this.now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + day);
    d.setHours(Math.floor(hour), Math.round((hour % 1) * 60));
    return d.getTime();
  }

  /** On the coming night: a night ends at six, so at 1 a.m. that is still today's date. */
  tomorrow(hour: number): number {
    return this.at(new Date(this.now).getHours() < 6 ? 0 : 1, hour);
  }

  /** The next given weekday (0 = Sunday), always at least one day away. */
  next(weekday: number, hour: number): number {
    const today = new Date(this.now).getDay();
    return this.at(((weekday - today + 6) % 7) + 1, hour);
  }

  nextId(prefix: string): string {
    this.seq += 1;
    return `${prefix}${this.seq}`;
  }

  user(id: string): UserProfile {
    const u = this.people.get(id);
    if (!u) throw new Error(`Demo city: no user ${id}`);
    return u;
  }

  party(id: string): TipsyEvent {
    const e = this.parties.get(id);
    if (!e) throw new Error(`Demo city: no event ${id}`);
    return e;
  }

  snap(id: string) {
    const { displayName, handle, avatarUrl } = this.user(id);
    return { displayName, handle, avatarUrl };
  }

  private who(id: string) {
    const { displayName, avatarUrl } = this.user(id);
    return { displayName, avatarUrl };
  }

  addUser(
    id: string,
    handle: string,
    displayName: string,
    extra: Partial<UserProfile> = {},
  ) {
    const user: UserProfile = {
      id,
      handle,
      displayName,
      bio: "",
      avatarUrl: null,
      coverUrl: null,
      role: "both",
      age: 26,
      interests: ["House music", "Cocktails", "Beach days"],
      socialLinks: {},
      isVerified: false,
      stats: {
        hosted: 2,
        attended: 11,
        followers: 180,
        following: 150,
        rating: 4.6,
        ratingCount: 12,
      },
      settings: {
        discoverable: true,
        allowFriendRequests: true,
        pushEnabled: true,
        quiet: [],
      },
      createdAt: this.now - 200 * DAY,
      updatedAt: this.now - DAY,
      ...extra,
    };
    this.people.set(id, user);
    this.db.users.push(user);
  }

  /** Adds an event with its host as a member and its group chat. */
  addParty(id: string, hostId: string, input: PartyInput) {
    const host = this.user(hostId);
    const { exact, address, areaLabel, city, openAddress, ...rest } = input;
    const event: TipsyEvent = {
      id,
      hostId,
      host: {
        ...this.snap(hostId),
        isVerified: host.isVerified,
        rating: host.stats.rating,
      },
      description: "",
      category: "house",
      coverUrl: null,
      coverVideoUrl: null,
      gallery: [],
      timezone: "Europe/Athens",
      capacity: 40,
      counts: { approved: 0, pending: 0, interested: 0, media: 0 },
      minAge: 18,
      maxAge: null,
      rules: ["Respect the space", "No photos without consent"],
      amenities: [],
      music: ["mixed"],
      playlistUrl: null,
      dressCode: null,
      entry: { type: "free", price: null, currency: "EUR" },
      visibility: "public",
      status: "upcoming",
      location: {
        exact,
        address,
        postalCode: null,
        approx: approximateLocation(exact, areaLabel, dice(id)),
        city: city ?? "Athens",
        hiddenUntilApproved: !openAddress,
      },
      coHostIds: [],
      tags: [],
      isFeatured: false,
      guestPreview: [],
      detailsHidden: false,
      previous: null,
      albumOpenTo: [],
      keyHour: null,
      jobs: {},
      jobsTaken: [],
      off: [],
      createdAt: this.now - 6 * DAY,
      updatedAt: this.now - HOUR,
      ...rest,
    };
    this.parties.set(id, event);
    this.db.events.push(event);
    this.db.chats.push({
      id: `c_event_${id}`,
      type: "event",
      eventId: id,
      name: event.title,
      photoUrl: event.coverUrl,
      participantIds: [],
      participants: {},
      lastMessage: null,
      unread: {},
      readAt: {},
      typing: {},
      mutedBy: [],
      createdAt: event.createdAt,
      updatedAt: event.createdAt,
    });
    this.join(id, hostId, { role: "host", joinedAt: event.createdAt });
    event.coHostIds.forEach((uid) => this.join(id, uid, { role: "cohost" }));
  }

  /** A party hosted again. `albumShared` lets its guests see the photos of last time. */
  follows(laterId: string, earlierId: string, albumShared: boolean) {
    const earlier = this.party(earlierId);
    const { id, title, startsAt } = earlier;
    this.party(laterId).previous = { id, title, startsAt, albumShared };
    if (albumShared) earlier.albumOpenTo = [laterId, ...earlier.albumOpenTo];
  }

  /** Puts someone on the guest list and in the group chat. */
  join(
    eventId: string,
    userId: string,
    opts: {
      role?: EventMember["role"];
      plusOnes?: number;
      checkedInAt?: number | null;
      joinedAt?: number;
    } = {},
  ) {
    this.db.members.push({
      id: `${eventId}_${userId}`,
      eventId,
      userId,
      role: opts.role ?? "guest",
      user: this.snap(userId),
      plusOnes: opts.plusOnes ?? 0,
      checkedInAt: opts.checkedInAt ?? null,
      joinedAt: opts.joinedAt ?? this.now - 2 * DAY + this.db.members.length * MIN,
      job: null,
    });
    const chat = this.chat(`c_event_${eventId}`);
    chat.participantIds.push(userId);
    chat.participants[userId] = this.who(userId);
  }

  /** A join request. Approving one also puts the guest on the list. */
  ask(
    eventId: string,
    userId: string,
    status: EventRequest["status"],
    opts: {
      message?: string | null;
      plusOnes?: number;
      ago?: number;
      checkedInAt?: number | null;
      extra?: Partial<EventRequest>;
    } = {},
  ) {
    const u = this.user(userId);
    const createdAt = this.now - (opts.ago ?? DAY);
    const answered = status !== "pending" && status !== "cancelled";
    const answeredAt = answered
      ? createdAt + Math.min(3 * HOUR, (opts.ago ?? DAY) / 2)
      : null;
    this.db.requests.push({
      id: `${eventId}_${userId}`,
      eventId,
      userId,
      user: { ...this.snap(userId), age: u.age, attended: u.stats.attended },
      hostId: this.party(eventId).hostId,
      status,
      message: opts.message ?? null,
      plusOnes: opts.plusOnes ?? 0,
      answeredAt,
      createdAt,
      ...NOTHING_EXTRA,
      ...opts.extra,
    });
    if (status === "approved") {
      this.join(eventId, userId, {
        plusOnes: opts.plusOnes,
        checkedInAt: opts.checkedInAt,
        joinedAt: answeredAt ?? createdAt,
      });
    }
  }

  chat(chatId: string): Chat {
    const c = this.db.chats.find((x) => x.id === chatId);
    if (!c) throw new Error(`Demo city: no chat ${chatId}`);
    return c;
  }

  block(byId: string, userId: string, ago: number) {
    this.db.blocks.push({ id: `${byId}_${userId}`, byId, userId, createdAt: this.now - ago });
  }

  addDm(id: string, a: string, b: string, extra: Partial<Chat> = {}) {
    this.db.chats.push({
      id,
      type: "dm",
      eventId: null,
      name: null,
      photoUrl: null,
      participantIds: [a, b],
      participants: { [a]: this.who(a), [b]: this.who(b) },
      lastMessage: null,
      unread: {},
      readAt: {},
      typing: {},
      mutedBy: [],
      createdAt: this.now - 30 * DAY,
      updatedAt: this.now - 30 * DAY,
      ...extra,
    });
  }

  say(
    chatId: string,
    senderId: string,
    text: string,
    ago: number,
    extra: Partial<Message> = {},
  ): Message {
    const msg: Message = {
      id: this.nextId("m"),
      chatId,
      senderId,
      sender: this.who(senderId),
      type: "text",
      text,
      mediaUrl: null,
      mediaAspectRatio: null,
      replyTo: null,
      reactions: {},
      pending: false,
      createdAt: this.now - ago,
      ...extra,
    };
    this.db.messages.push(msg);
    return msg;
  }

  addMedia(
    id: string,
    eventId: string,
    ownerId: string,
    input: {
      shot?: string;
      url?: string;
      kind?: MediaItem["kind"];
      aspectRatio?: number;
      caption?: string | null;
      likedBy?: string[];
      /** Only when more people liked it than live in the demo city. */
      likeCount?: number;
      at: number;
    },
  ) {
    const url = input.url ?? photo(input.shot ?? SHOTS[0], 900);
    this.db.media.push({
      id,
      eventId,
      ownerId,
      owner: this.snap(ownerId),
      kind: input.kind ?? "photo",
      url,
      thumbUrl: input.kind === "video" ? photo(input.shot ?? SHOTS[0], 900) : url,
      aspectRatio: input.aspectRatio ?? 1,
      caption: input.caption ?? null,
      likeCount: input.likeCount ?? input.likedBy?.length ?? 0,
      commentCount: 0,
      likedBy: input.likedBy ?? [],
      createdAt: input.at,
    });
  }

  comment(mediaId: string, userId: string, text: string, ago: number) {
    this.db.mediaComments.push({
      id: this.nextId("mc"),
      mediaId,
      userId,
      user: this.who(userId),
      text,
      createdAt: this.now - ago,
    });
  }

  addStory(
    ownerId: string,
    input: {
      shot?: string;
      url?: string;
      ago: number;
      eventId?: string;
      viewedBy?: string[];
      kind?: Story["kind"];
    },
  ) {
    const createdAt = this.now - input.ago;
    this.db.stories.push({
      id: this.nextId("s"),
      ownerId,
      owner: this.snap(ownerId),
      eventId: input.eventId ?? null,
      eventTitle: input.eventId ? this.party(input.eventId).title : null,
      kind: input.kind ?? "photo",
      url: input.url ?? photo(input.shot ?? SHOTS[0], 900),
      expiresAt: createdAt + DAY,
      viewedBy: input.viewedBy ?? [],
      createdAt,
    });
  }

  befriend(
    from: string,
    to: string,
    status: Friendship["status"],
    ago = 20 * DAY,
  ) {
    const [low, high] = [from, to].sort() as [string, string];
    this.db.friendships.push({
      id: `${low}_${high}`,
      userIds: [low, high],
      requestedBy: from,
      status,
      users: { [from]: this.snap(from), [to]: this.snap(to) },
      createdAt: this.now - ago,
      acceptedAt: status === "accepted" ? this.now - ago + HOUR : null,
    });
  }

  tell(
    userId: string,
    type: AppNotification["type"],
    title: string,
    body: string,
    ago: number,
    data: AppNotification["data"] = {},
    opts: { read?: boolean; imageUrl?: string | null } = {},
  ) {
    this.db.notifications.push({
      id: this.nextId("n"),
      userId,
      type,
      title,
      body,
      imageUrl: opts.imageUrl ?? null,
      data,
      read: opts.read ?? false,
      createdAt: this.now - ago,
    });
  }

  /** `votes[i]` is the list of people who chose option i. */
  addPoll(
    eventId: string,
    createdBy: string,
    question: string,
    options: string[],
    votes: string[][],
    ago: number,
    closesAt: number | null = null,
  ) {
    const votedBy: Record<string, string> = {};
    votes.forEach((ids, i) => ids.forEach((uid) => (votedBy[uid] = `o${i}`)));
    this.db.polls.push({
      id: this.nextId("p"),
      eventId,
      createdBy,
      question,
      options: options.map((label, i) => ({
        id: `o${i}`,
        label,
        votes: votes[i]?.length ?? 0,
      })),
      votedBy,
      closesAt,
      createdAt: this.now - ago,
    });
  }

  announce(eventId: string, text: string, ago: number, pinned = false) {
    this.db.announcements.push({
      id: this.nextId("a"),
      eventId,
      hostId: this.party(eventId).hostId,
      text,
      pinned,
      createdAt: this.now - ago,
    });
  }
}

/** Guests who checked in, without the hosts. */
export const cameTo = (db: DemoDb, eventId: string) =>
  db.members.filter((m) => m.eventId === eventId && m.role === "guest" && m.checkedInAt).length;

/** Recomputes every counter and preview from the rows they summarize. */
export function syncCounts(db: DemoDb) {
  for (const e of db.events) {
    e.counts.approved = db.members
      .filter((m) => m.eventId === e.id)
      .reduce((sum, m) => sum + 1 + m.plusOnes, 0);
    e.counts.pending = db.requests.filter(
      (r) => r.eventId === e.id && r.status === "pending",
    ).length;
    e.counts.media = db.media.filter((m) => m.eventId === e.id).length;
    e.jobsTaken = db.requests.flatMap((r) => (r.eventId === e.id && r.jobGiven && r.job ? [r.job] : []));
    if (e.status === "ended") e.counts.checkedIn = cameTo(db, e.id);
  }
  for (const u of db.users) {
    const nights = db.events.filter((e) => e.hostId === u.id && e.counts.checkedIn !== undefined);
    if (nights.length) u.stats.welcomed = nights.reduce((sum, e) => sum + e.counts.checkedIn!, 0);
  }
  for (const m of db.media) {
    m.commentCount = db.mediaComments.filter((c) => c.mediaId === m.id).length;
  }
  for (const chat of db.chats) {
    const last = db.messages
      .filter((m) => m.chatId === chat.id && m.type !== "system")
      .reduce<Message | null>(
        (a, b) => (!a || b.createdAt >= a.createdAt ? b : a),
        null,
      );
    if (!last) continue;
    chat.lastMessage = {
      text:
        last.type === "image"
          ? "📷 Photo"
          : last.type === "video"
            ? "🎥 Video"
            : last.text,
      senderId: last.senderId,
      type: last.type,
      at: last.createdAt,
    };
    chat.updatedAt = last.createdAt;
  }
}
