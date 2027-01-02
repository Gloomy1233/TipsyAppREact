/**
 * Firestore documents to domain models.
 *
 * Any account can write to Firestore with its own client, so a document is
 * checked before the app sees it. A field that only decorates falls back to a
 * harmless value. A document missing something a screen depends on is reported
 * and skipped, so one bad row can't take down a list.
 *
 * Timestamps become epoch ms, nested ones too. A time the server hasn't
 * confirmed yet is estimated, so a message just sent already has a date.
 */
import {
  Timestamp,
  type DocumentSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";
import { z } from "zod";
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
  JobKind,
  LiveNow,
  LiveReaction,
  MediaComment,
  MediaItem,
  Message,
  MyMeeting,
  NeighbourNote,
  NeighbourSignal,
  PingSettings,
  Ring,
  SongVote,
  Story,
  TipsyEvent,
  UserProfile,
} from "@/types/models";
import { AMENITIES, EVENT_CATEGORIES, MUSIC_GENRES } from "@/constants/events";
import { NEWS_KINDS } from "@/utils/news";
import { PARTY_EXTRAS } from "@/utils/extras";
import type { Meet, MeetStreet } from "@/utils/meetRoom";
import { JOB_KINDS } from "@/utils/night";
import { reportError } from "../errors";

export type Model<T> = z.ZodType<T, z.ZodTypeDef, unknown>;

// -- building blocks ---------------------------------------------------------

const time = z.unknown().transform((value, ctx) => {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === "number" && Number.isFinite(value)) return value;
  ctx.addIssue({ code: "custom", message: "Expected a time" });
  return z.NEVER;
});
const timeOrNull = time.nullable().catch(null);

const id = z.string().min(1);
const count = z.number().finite().catch(0);
const flag = (fallback: boolean) => z.boolean().catch(fallback);
const text = z.string().catch("");
const textOrNull = z.string().nullable().catch(null);
const textList = z.array(z.string()).catch([]);
const recordOf = <T extends z.ZodTypeAny>(value: T) => z.record(value).catch({});

/** Keeps the values this version of the app knows. */
const known = <T extends string>(options: readonly { id: T }[]) =>
  z
    .array(z.unknown())
    .catch([])
    .transform((list) =>
      list.filter((v): v is T => options.some((o) => o.id === v)),
    );

const point: Model<GeoPointLite> = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

const jobKind: Model<JobKind> = z.enum(["door", "music", "introducer"]);
const minutes = z.number().int().nonnegative();

const name = z.string().catch("Someone");
const face = z.object({ displayName: name, avatarUrl: textOrNull });
const person = face.extend({ handle: text });

// -- models --------------------------------------------------------------------

/** Lenient on purpose: without a profile, its owner can't use the app at all. */
export const userModel: Model<UserProfile> = z.object({
  id,
  handle: text,
  displayName: name,
  bio: text,
  avatarUrl: textOrNull,
  coverUrl: textOrNull,
  role: z.enum(["host", "guest", "both"]).catch("both"),
  age: z.number().nullable().catch(null),
  interests: textList,
  socialLinks: z
    .object({
      instagram: z.string().optional().catch(undefined),
      tiktok: z.string().optional().catch(undefined),
      spotify: z.string().optional().catch(undefined),
      website: z.string().optional().catch(undefined),
    })
    .catch({}),
  isVerified: flag(false),
  hostScore: z
    .object({ again: count, of: count, liked: z.object({ safe: count, warm: count, music: count, people: count, described: count }) })
    .nullable()
    .catch(null),
  stats: z.preprocess(
    (v) => v ?? {},
    z.object({
      hosted: count,
      attended: count,
      followers: count,
      following: count,
      rating: count,
      ratingCount: count,
      welcomed: count.optional(),
    }),
  ),
  settings: z.preprocess(
    (v) => v ?? {},
    z.object({
      discoverable: flag(true),
      allowFriendRequests: flag(true),
      pushEnabled: flag(true),
      quiet: z
        .array(z.unknown())
        .catch([])
        .transform((list) => NEWS_KINDS.filter((kind) => list.includes(kind))),
    }),
  ),
  createdAt: time.catch(0),
  updatedAt: time.catch(0),
});

export const eventModel: Model<TipsyEvent> = z.object({
  id,
  hostId: id,
  host: person.extend({ isVerified: flag(false), rating: count }),
  title: z.string(),
  description: text,
  category: z.enum(ids(EVENT_CATEGORIES)).catch("house"),
  coverUrl: textOrNull,
  coverVideoUrl: textOrNull,
  gallery: textList,
  startsAt: time,
  endsAt: time,
  timezone: z.string().catch("Europe/Athens"),
  capacity: z.number().finite(),
  counts: z.object({
    approved: count,
    pending: count,
    interested: count,
    media: count,
    checkedIn: z.number().finite().optional().catch(undefined),
  }),
  minAge: z.number().nullable().catch(null),
  maxAge: z.number().nullable().catch(null),
  rules: textList,
  amenities: known(AMENITIES),
  music: known(MUSIC_GENRES),
  playlistUrl: textOrNull,
  dressCode: textOrNull,
  entry: z.object({
    type: z.enum(["free", "paid"]),
    price: z.number().nullable().catch(null),
    currency: z.string().catch("EUR"),
  }),
  visibility: z.enum(["public", "private", "inviteOnly"]),
  status: z.enum(["draft", "upcoming", "live", "ended", "cancelled"]),
  location: z.object({
    approx: z.object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
      radiusM: z.number().positive().catch(600),
      areaLabel: text,
    }),
    city: text,
    hiddenUntilApproved: flag(true),
  }),
  coHostIds: textList,
  tags: textList,
  isFeatured: flag(false),
  guestPreview: z.array(face).catch([]),
  // Known once the private documents have been asked for.
  detailsHidden: z.unknown().transform(() => false),
  previous: z
    .object({ id, title: text, startsAt: time, albumShared: flag(false) })
    .nullable()
    .catch(null),
  albumOpenTo: textList,
  keyHour: z.object({ opensBefore: minutes, locksAfter: minutes }).nullable().catch(null),
  jobs: z
    .object({
      door: minutes.optional().catch(undefined),
      music: minutes.optional().catch(undefined),
      introducer: minutes.optional().catch(undefined),
    })
    .catch({}),
  jobsTaken: z
    .array(z.unknown())
    .catch([])
    .transform((list) => JOB_KINDS.filter((kind) => list.includes(kind))),
  // Parties from before there was a choice have everything.
  off: z
    .array(z.unknown())
    .catch([])
    .transform((list) => PARTY_EXTRAS.filter((extra) => list.includes(extra))),
  createdAt: time.catch(0),
  updatedAt: time.catch(0),
});

/** `events/{id}/private/location` */
export const privateLocationModel: Model<{
  exact: GeoPointLite | null;
  address: string | null;
  postalCode: string | null;
}> = z.object({
  exact: point.nullable().catch(null),
  address: textOrNull,
  postalCode: textOrNull,
});

/** `events/{id}/private/details`, for private parties only. */
export const privateDetailsModel: Model<
  Pick<TipsyEvent, "description" | "rules" | "playlistUrl" | "dressCode">
> = z.object({
  description: text,
  rules: textList,
  playlistUrl: textOrNull,
  dressCode: textOrNull,
});

/** `users/{id}/private/account` */
export const accountModel: Model<{ birthDate: number }> = z.object({ birthDate: time });

export const requestModel: Model<EventRequest> = z.object({
  id,
  eventId: id,
  userId: id,
  user: person.extend({ age: z.number().nullable().catch(null), attended: count }),
  hostId: id,
  status: z.enum(["pending", "approved", "rejected", "cancelled", "blocked"]),
  message: textOrNull,
  plusOnes: count,
  answeredAt: timeOrNull,
  createdAt: time,
  guests: z
    .array(
      z.object({
        id: z.string(),
        name,
        status: z.enum(["with", "keySent", "keyUsed", "cant"]),
        code: textOrNull,
      }),
    )
    .catch([]),
  guestsOldEnough: z.boolean().nullable().catch(null),
  job: jobKind.nullable().catch(null),
  jobGiven: flag(false),
  seenAt: timeOrNull,
  byKey: flag(false),
  invitedBy: z.object({ userId: id, displayName: name }).nullable().catch(null),
  takenBack: flag(false),
  left: flag(false),
});

export const memberModel: Model<EventMember> = z.object({
  id,
  eventId: id,
  userId: id,
  role: z.enum(["host", "cohost", "guest"]),
  user: person,
  plusOnes: count,
  checkedInAt: timeOrNull,
  joinedAt: time,
  job: z.object({ kind: jobKind, startsAt: time, endsAt: time }).nullable().catch(null),
});

const messageType = z.enum(["text", "image", "video", "system", "announcement"]);

export const chatModel: Model<Chat> = z.object({
  id,
  type: z.enum(["dm", "event", "announcements"]),
  eventId: textOrNull,
  name: textOrNull,
  photoUrl: textOrNull,
  participantIds: z.array(z.string()),
  participants: recordOf(face),
  lastMessage: z
    .object({ text, senderId: text, type: messageType, at: time })
    .nullable()
    .catch(null),
  unread: recordOf(count),
  readAt: recordOf(time),
  typing: recordOf(time),
  mutedBy: textList,
  createdAt: time.catch(0),
  updatedAt: time,
});

export const messageModel: Model<Message> = z.object({
  id,
  chatId: text,
  senderId: id,
  sender: face,
  type: messageType,
  text: z.string(),
  mediaUrl: textOrNull,
  mediaAspectRatio: z.number().positive().nullable().catch(null),
  replyTo: z
    .object({ messageId: z.string(), text, senderName: name })
    .nullable()
    .catch(null),
  reactions: recordOf(textList),
  pending: flag(false),
  createdAt: time,
});

const mediaKind = z.enum(["photo", "video"]);

export const mediaModel: Model<MediaItem> = z.object({
  id,
  eventId: id,
  ownerId: id,
  owner: person,
  kind: mediaKind,
  url: z.string(),
  thumbUrl: textOrNull,
  aspectRatio: z.number().positive().finite().catch(1),
  caption: textOrNull,
  likeCount: count,
  commentCount: count,
  likedBy: textList,
  createdAt: time,
});

export const commentModel: Model<MediaComment> = z.object({
  id,
  mediaId: text,
  userId: id,
  user: face,
  text: z.string(),
  createdAt: time,
});

export const storyModel: Model<Story> = z.object({
  id,
  ownerId: id,
  owner: person,
  eventId: textOrNull,
  eventTitle: textOrNull,
  kind: mediaKind,
  url: z.string(),
  expiresAt: time,
  viewedBy: textList,
  createdAt: time,
});

export const friendshipModel: Model<Friendship> = z.object({
  id,
  userIds: z.tuple([z.string(), z.string()]),
  requestedBy: id,
  status: z.enum(["pending", "accepted"]),
  users: z.record(person),
  createdAt: time,
  acceptedAt: timeOrNull,
});

export const notificationModel: Model<AppNotification> = z.object({
  id,
  userId: id,
  type: z.enum([
    "requestApproved",
    "requestRejected",
    "newRequest",
    "eventReminder",
    "eventLive",
    "eventCancelled",
    "eventUpdated",
    "nearbyEvent",
    "friendRequest",
    "friendAccepted",
    "newFollower",
    "message",
    "mention",
    "mediaLike",
    "mediaComment",
    "announcement",
    "hostedAgain",
    "stillComing",
    "guestNews",
    "job",
    "doorAlert",
    "farewellNotes",
  ]),
  title: z.string(),
  body: text,
  imageUrl: textOrNull,
  data: z
    .object({
      eventId: z.string().optional(),
      chatId: z.string().optional(),
      userId: z.string().optional(),
      mediaId: z.string().optional(),
      requestId: z.string().optional(),
      byId: z.string().optional(),
    })
    .catch({}),
  read: flag(false),
  createdAt: time,
});

export const announcementModel: Model<EventAnnouncement> = z.object({
  id,
  eventId: id,
  hostId: id,
  text: z.string(),
  pinned: flag(false),
  createdAt: time,
});

/** Totals are counted from the votes, because a voter can only write their own. */
export const pollModel: Model<EventPoll> = z
  .object({
  id,
  eventId: id,
  createdBy: text,
  question: z.string(),
  options: z.array(z.object({ id: z.string(), label: text })),
  votedBy: recordOf(z.string()),
  closesAt: timeOrNull,
  createdAt: time,
})
  .transform((poll) => {
    const votes = Object.values(poll.votedBy);
    return {
      ...poll,
      options: poll.options.map((o) => ({ ...o, votes: votes.filter((v) => v === o.id).length })),
    };
  });

export const reactionModel: Model<LiveReaction> = z.object({
  id,
  eventId: id,
  userId: id,
  emoji: z.string(),
  createdAt: time,
});

// -- the key, the door and the end of the night ----------------------------------

/** `users/{id}/private/push`. What isn't there is on. */
export const pushModel: Model<PingSettings & { tokens: string[] }> = z.object({
  tokens: textList,
  parties: flag(true),
  requests: flag(true),
  messages: flag(true),
});

/** `users/{id}/private/hidden`: everyone blocked, in either direction. */
export const hiddenModel: Model<{ ids: string[] }> = z.object({ ids: textList });

/** `blocks/{byId_userId}` */
export const blockModel: Model<{ userId: string; user: z.infer<typeof person>; createdAt: number }> =
  z.object({ userId: id, user: person, createdAt: time });

/** `events/{id}/keys/{userId}` */
export const keyModel: Model<GuestKey> = z
  .object({
    id,
    answer: z.enum(["coming", "cant"]).nullable().catch(null),
    plusOnes: count,
    answeredAt: timeOrNull,
    askedAgainAt: timeOrNull,
  })
  .transform(({ id: userId, ...key }) => ({ userId, ...key }));

/** `events/{id}/private/entry` */
export const entryModel: Model<EntryInfo> = z.object({
  bell: textOrNull,
  floor: textOrNull,
  hint: textOrNull,
  exit: textOrNull,
});

/** `events/{id}/private/door` */
export const doorModel: Model<DoorTeam> = z.object({ people: textList, watching: recordOf(time) });

/** `events/{id}/rings/{userId}` */
export const ringModel: Model<Ring> = z
  .object({
    id,
    plusOnes: count,
    at: time,
    count: z.number().int().positive(),
    status: z.enum(["waiting", "taken", "in"]),
    takenBy: textOrNull,
  })
  .transform(({ id: userId, ...ring }) => ({ userId, ...ring }));

/** `events/{id}/doorAlerts/{userId}` */
export const doorAlertModel: Model<DoorAlert> = z
  .object({ id, by: id, at: time })
  .transform(({ id: userId, ...alert }) => ({ userId, ...alert }));

/** `invites/{code}` */
export const inviteModel: Model<Invite> = z
  .object({
    id,
    eventId: id,
    kind: z.enum(["host", "plusOne"]),
    fromId: id,
    fromName: name,
    guestId: textOrNull,
    label: textOrNull,
    maxUses: z.number().int().positive(),
    usedBy: textList,
    closed: flag(false),
    createdAt: time,
  })
  .transform(({ id: code, ...invite }) => ({ code, ...invite }));

/** `events/{id}/live/now` */
export const liveNowModel: Model<LiveNow> = z.object({ checkedIn: count, newHere: count });

/** `events/{id}/live/ending` */
export const endingModel: Model<Ending> = z.object({
  songsLeft: z.number().int().min(0).max(3),
  options: z.array(z.object({ id: z.string(), label: text })).catch([]),
  line: textOrNull,
  tally: recordOf(count),
  winnerId: textOrNull,
  startedAt: time,
});

/** `events/{id}/live/ending/votes/{userId}` */
export const songVoteModel: Model<SongVote> = z
  .object({ id, optionId: z.string(), at: time })
  .transform(({ id: userId, ...vote }) => ({ userId, ...vote }));

/** `events/{id}/live/game` */
export const gameModel: Model<Game> = z.object({
  kind: z.enum(["truth", "never", "likely", "rather", "kings", "phone"]),
  sips: flag(false),
  seed: count,
  round: count,
  phase: z.enum(["ask", "show"]),
  turnId: textOrNull,
  choice: z.enum(["truth", "dare"]).nullable().catch(null),
  tally: recordOf(count),
  players: z.array(z.string()).catch([]),
  dealerId: id,
  startedAt: time,
  roundAt: time,
});

/** `events/{id}/live/game/answers/{userId}` */
export const gameAnswerModel: Model<GameAnswer> = z
  .object({ id, round: count, choice: z.string(), at: time })
  .transform(({ id: userId, ...answer }) => ({ userId, ...answer }));

/** `events/{id}/players/{userId}` */
export const myMeetingModel: Model<MyMeeting> = z.object({
  in: flag(false),
  as: z.enum(["woman", "man", "nonbinary", "unsaid"]).catch("unsaid"),
  wish: z.enum(["women", "men", "everyone"]).catch("everyone"),
  clue: textOrNull,
  lookingAt: timeOrNull,
  nobody: z.enum(["busy", "none"]).nullable().catch(null),
  lights: count,
});

/** `events/{id}/meets/{meetId}` */
export const meetModel: Model<Meet> = z.object({
  id,
  kind: z.enum(["pair", "face", "duel"]),
  userIds: z.array(z.string()).length(2),
  people: recordOf(z.object({ name: text, avatarUrl: textOrNull, clue: textOrNull })),
  card: count,
  pictures: recordOf(count),
  answers: recordOf(z.string()),
  clash: flag(false),
  state: z.enum(["asked", "open", "done", "no"]),
  winnerId: textOrNull,
  lit: flag(false),
  at: time,
  endsAt: time,
});

/** `events/{id}/live/street` */
export const streetModel: Model<MeetStreet> = z.object({
  lights: count,
  people: z.array(z.object({ userId: z.string(), name: text, avatarUrl: textOrNull, lights: count })).catch([]),
});

/** `reviews/{eventId_userId}` */
export const reviewModel: Model<HostReview> = z.object({
  again: z.enum(["yes", "maybe", "no"]),
  good: z.array(z.enum(["safe", "warm", "music", "people", "described"])).catch([]),
  at: time,
});

/** `events/{id}/records/{userId}` */
export const recordModel: Model<GuestRecord & { id: string }> = z.object({ id, came: count, of: count });

/** `farewells/{eventId_userId}` */
export const farewellModel: Model<Farewell> = z.object({ note: z.string(), deliverAt: time });

/** `events/{id}/notes/{userId}` */
export const farewellNoteModel: Model<FarewellNote> = z.object({
  userId: id,
  user: person,
  note: z.string(),
  at: time,
  answeredAt: timeOrNull,
});

/** `events/{id}/private/neighbour` */
export const neighbourTokenModel: Model<{ token: string }> = z.object({ token: id });

/** `neighbourNotes/{token}` */
export const neighbourNoteModel: Model<NeighbourNote> = z
  .object({
    id,
    startsAt: time,
    endsAt: time,
    answer: z.enum(["down", "five"]).nullable().catch(null),
    seenAt: timeOrNull,
    mutedUntil: timeOrNull,
    closed: flag(false),
  })
  .transform(({ id: token, ...note }) => ({ token, ...note }));

/** `neighbourNotes/{token}/signals/{slot}` */
export const neighbourSignalModel: Model<NeighbourSignal> = z.object({
  id,
  kind: z.enum(["bit", "far"]),
  at: time,
});

// -- reading -------------------------------------------------------------------

/** The document as a model, or null when it is missing or malformed. */
export function readDoc<T>(model: Model<T>, snap: DocumentSnapshot): T | null {
  if (!snap.exists()) return null;
  const result = model.safeParse({
    ...snap.data({ serverTimestamps: "estimate" }),
    id: snap.id,
    pending: snap.metadata?.hasPendingWrites,
  });
  if (result.success) return result.data;
  const fields = result.error.issues.map((i) => `${i.path.join(".")} (${i.message})`);
  reportError(fields.join(", "), `skipped malformed document ${snap.ref.path}`);
  return null;
}

/** Every well-formed document of a query, in the query's order. */
export function readDocs<T>(model: Model<T>, snap: QuerySnapshot): T[] {
  return snap.docs.flatMap((d) => readDoc(model, d) ?? []);
}

function ids<T extends string>(options: readonly { id: T }[]): [T, ...T[]] {
  return options.map((o) => o.id) as [T, ...T[]];
}
