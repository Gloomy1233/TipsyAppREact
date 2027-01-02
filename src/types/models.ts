import type { MeetPlayer } from "@/utils/meetRoom";

/**
 * Tipsy domain models.
 *
 * These interfaces mirror the Firestore schema 1:1. Timestamps are stored as
 * epoch milliseconds on the client (converted from Firestore Timestamps in
 * the service layer) so components never need firebase imports.
 */

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

export interface GeoPointLite {
  latitude: number;
  longitude: number;
}

/** Approximate location shown before a join request is approved. */
export interface ApproxLocation extends GeoPointLite {
  /** Radius (meters) of the privacy circle drawn on maps. */
  radiusM: number;
  /** Human label, e.g. "Glyfada area" */
  areaLabel: string;
}

export type UserRole = "host" | "guest" | "both";

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export interface SocialLinks {
  instagram?: string;
  tiktok?: string;
  spotify?: string;
  website?: string;
}

export interface UserProfile {
  id: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  role: UserRole;
  age: number | null;
  interests: string[];
  socialLinks: SocialLinks;
  /** Verification badge for trusted hosts. */
  isVerified: boolean;
  /** Null until five different guests have said something. */
  hostScore?: HostScore | null;
  stats: {
    hosted: number;
    attended: number;
    followers: number;
    following: number;
    rating: number; // 0..5 host rating
    ratingCount: number;
    /** Guests who came to the parties of this host, all of them together. */
    welcomed?: number;
  };
  settings: {
    /** Can be found by searching. */
    discoverable: boolean;
    allowFriendRequests: boolean;
    pushEnabled: boolean;
    /** News this person has switched off. */
    quiet: NewsKind[];
  };
  createdAt: number;
  updatedAt: number;
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export type EventCategory =
  | "house"
  | "rooftop"
  | "pool"
  | "beach"
  | "bbq"
  | "clubbing"
  | "cocktail"
  | "games"
  | "outdoor"
  | "boat"
  | "festival"
  | "afterparty";

export type EventVisibility = "public" | "private" | "inviteOnly";

export type EventStatus =
  | "draft"
  | "upcoming"
  | "live"
  | "ended"
  | "cancelled";

export type EntryType = "free" | "paid";

export type MusicGenre =
  | "house"
  | "techno"
  | "hiphop"
  | "rnb"
  | "pop"
  | "latin"
  | "afrobeats"
  | "rock"
  | "indie"
  | "disco"
  | "greek"
  | "mixed";

export type Amenity =
  | "pool"
  | "dj"
  | "food"
  | "drinks"
  | "byob"
  | "games"
  | "smoking"
  | "parking"
  | "dancefloor"
  | "karaoke"
  | "photobooth"
  | "hottub"
  | "garden"
  | "view"
  | "soundsystem";

export interface EventLocation {
  /** Exact point — only readable by approved members (enforced by rules). */
  exact?: GeoPointLite | null;
  /** Full street address — only for approved members. */
  address?: string | null;
  /** Postal / ZIP — only for approved members. */
  postalCode?: string | null;
  /** Approximate circle everyone can see. */
  approx: ApproxLocation;
  city: string;
  /** Whether the exact address is hidden until approval. */
  hiddenUntilApproved: boolean;
}

export interface TipsyEvent {
  id: string;
  hostId: string;
  /** Denormalized host snapshot to avoid N+1 reads on feeds. */
  host: {
    displayName: string;
    handle: string;
    avatarUrl: string | null;
    isVerified: boolean;
    rating: number;
  };
  title: string;
  description: string;
  category: EventCategory;
  /** Also the still of `coverVideoUrl`, for cards and while the video loads. */
  coverUrl: string | null;
  /** A few seconds without sound, for the top of its page. */
  coverVideoUrl: string | null;
  gallery: string[];
  startsAt: number;
  endsAt: number;
  timezone: string;
  capacity: number;
  /** Denormalized counters maintained by Cloud Functions. */
  counts: {
    approved: number;
    pending: number;
    interested: number;
    media: number;
    /** Guests who came. Known once the party is over. */
    checkedIn?: number;
  };
  minAge: number | null;
  maxAge: number | null;
  rules: string[];
  amenities: Amenity[];
  music: MusicGenre[];
  playlistUrl: string | null;
  dressCode: string | null;
  entry: {
    type: EntryType;
    /** Minor units (cents). Placeholder until payments launch. */
    price: number | null;
    currency: string;
  };
  visibility: EventVisibility;
  status: EventStatus;
  location: EventLocation;
  /** Co-hosts who can manage requests. */
  coHostIds: string[];
  tags: string[];
  isFeatured: boolean;
  /** A few first names and photos for people who aren't in. Public parties only. */
  guestPreview: { displayName: string; avatarUrl: string | null }[];
  /**
   * A private party seen from outside: description, rules, dress code and
   * playlist are empty because the viewer may not read them.
   */
  detailsHidden: boolean;
  /** The earlier party this one follows, when it is hosted again. */
  previous: PreviousParty | null;
  /** Later parties whose guests may look at this album. Newest first, three at most. */
  albumOpenTo: string[];
  /** When the address opens for guests who say they're coming. Null: right after approval. */
  keyHour: KeyHour | null;
  /** Small jobs a guest may take, each with its start in minutes after the party's. Free parties only. */
  jobs: Partial<Record<JobKind, number>>;
  /** Jobs somebody has. */
  jobsTaken: JobKind[];
  /** What the host doesn't want at this party. Usually nothing. */
  off: PartyExtra[];
  createdAt: number;
  updatedAt: number;
}

/**
 * What a party can do without.
 * - `wall`: photos and videos for everyone on the list.
 * - `games`: the games in live mode.
 * - `bell`: "I'm downstairs". Without it people walk in and check in.
 * - `meet`: "Meet people", for guests who would like to be introduced.
 */
export type PartyExtra = "wall" | "games" | "bell" | "meet";

/** A copy, because the guests of the next party may not be able to read the earlier one. */
export interface PreviousParty {
  id: string;
  title: string;
  startsAt: number;
  /** Guests of the new party may look at the photos of this one. */
  albumShared: boolean;
}

/** Minutes, so that they move with the party. */
export interface KeyHour {
  opensBefore: number;
  locksAfter: number;
}

export type JobKind = "door" | "music" | "introducer";

/** Derived, client-side convenience states. */
export type EventDerivedState =
  | "upcoming"
  | "startingSoon"
  | "live"
  | "ended"
  | "cancelled"
  | "full";

// ---------------------------------------------------------------------------
// Requests & membership
// ---------------------------------------------------------------------------

export type RequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | "blocked";

export interface EventRequest {
  id: string; // `${eventId}_${userId}`
  eventId: string;
  userId: string;
  user: {
    displayName: string;
    handle: string;
    avatarUrl: string | null;
    age: number | null;
    attended: number;
  };
  hostId: string;
  status: RequestStatus;
  message: string | null;
  /** +1s the guest brings along. */
  plusOnes: number;
  answeredAt: number | null;
  createdAt: number;
  /** The friends they bring, by first name: all of them, or none. */
  guests: PlusOne[];
  /** What the guest says about those friends, where there is an age limit. */
  guestsOldEnough: boolean | null;
  /** A job they offer to do. */
  job: JobKind | null;
  jobGiven: boolean;
  /** When the host first looked at it. */
  seenAt: number | null;
  /** They let themselves in with a code. */
  byKey: boolean;
  invitedBy: { userId: string; displayName: string } | null;
  /** Why an approved request is cancelled: the host took the place back, or the guest can't come. */
  takenBack: boolean;
  left: boolean;
}

export type PlusOneStatus = "with" | "keySent" | "keyUsed" | "cant";

export interface PlusOne {
  id: string; // "g0" to "g4"
  name: string;
  status: PlusOneStatus;
  /** Their own code, once it was sent. */
  code: string | null;
}

export type MemberRole = "host" | "cohost" | "guest";

export interface EventMember {
  id: string; // `${eventId}_${userId}`
  eventId: string;
  userId: string;
  role: MemberRole;
  user: {
    displayName: string;
    handle: string;
    avatarUrl: string | null;
  };
  /** Friends this guest brings. */
  plusOnes: number;
  checkedInAt: number | null;
  joinedAt: number;
  job: { kind: JobKind; startsAt: number; endsAt: number } | null;
}

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

export type ChatType = "dm" | "event" | "announcements";

export interface Chat {
  id: string;
  type: ChatType;
  /** For event chats. */
  eventId: string | null;
  name: string | null;
  photoUrl: string | null;
  participantIds: string[];
  /** Denormalized snapshots keyed by userId. */
  participants: Record<
    string,
    { displayName: string; avatarUrl: string | null }
  >;
  lastMessage: {
    text: string;
    senderId: string;
    type: MessageType;
    at: number;
  } | null;
  /** Unread counters keyed by userId, maintained by Cloud Functions. */
  unread: Record<string, number>;
  /** When each person last had the chat open, keyed by userId. */
  readAt: Record<string, number>;
  typing: Record<string, number>;
  mutedBy: string[];
  createdAt: number;
  updatedAt: number;
}

export type MessageType = "text" | "image" | "video" | "system" | "announcement";

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  sender: { displayName: string; avatarUrl: string | null };
  type: MessageType;
  text: string;
  mediaUrl: string | null;
  mediaAspectRatio: number | null;
  replyTo: {
    messageId: string;
    text: string;
    senderName: string;
  } | null;
  reactions: Record<string, string[]>; // emoji -> userIds
  /** Written on this phone, not confirmed by the server yet. */
  pending: boolean;
  createdAt: number;
}

// ---------------------------------------------------------------------------
// Media & stories
// ---------------------------------------------------------------------------

export type MediaKind = "photo" | "video";

export interface MediaItem {
  id: string;
  eventId: string;
  ownerId: string;
  owner: { displayName: string; handle: string; avatarUrl: string | null };
  kind: MediaKind;
  url: string;
  thumbUrl: string | null;
  aspectRatio: number;
  caption: string | null;
  likeCount: number;
  commentCount: number;
  /** userIds who liked — capped client-side, source of truth in subcollection */
  likedBy: string[];
  createdAt: number;
}

export interface MediaComment {
  id: string;
  mediaId: string;
  userId: string;
  user: { displayName: string; avatarUrl: string | null };
  text: string;
  createdAt: number;
}

export interface Story {
  id: string;
  ownerId: string;
  owner: { displayName: string; handle: string; avatarUrl: string | null };
  eventId: string | null;
  eventTitle: string | null;
  kind: MediaKind;
  url: string;
  /** Epoch ms when the story disappears (24h after creation). */
  expiresAt: number;
  viewedBy: string[];
  createdAt: number;
}

// ---------------------------------------------------------------------------
// Social graph
// ---------------------------------------------------------------------------

export type FriendStatus = "pending" | "accepted";

/** "Would you go to another party of Maria's?" */
export type ReviewAgain = "yes" | "maybe" | "no";
export type ReviewGood = "safe" | "warm" | "music" | "people" | "described";
/** What I said about a party. Only I can read it. */
export interface HostReview {
  again: ReviewAgain;
  good: ReviewGood[];
  at: number;
}
/** What guests say about a host, counted by the server. One voice for each guest, for ever. */
export interface HostScore {
  /** Would come again, out of `of`. */
  again: number;
  of: number;
  liked: Record<ReviewGood, number>;
}
/** To how many parties somebody really came. */
export interface GuestRecord {
  came: number;
  of: number;
}

export interface Friendship {
  id: string; // `${lowUserId}_${highUserId}`
  userIds: [string, string];
  requestedBy: string;
  status: FriendStatus;
  users: Record<
    string,
    { displayName: string; handle: string; avatarUrl: string | null }
  >;
  createdAt: number;
  acceptedAt: number | null;
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export type NotificationType =
  | "requestApproved"
  | "requestRejected"
  | "newRequest"
  | "eventReminder"
  | "eventLive"
  | "eventCancelled"
  | "eventUpdated"
  | "nearbyEvent"
  | "friendRequest"
  | "friendAccepted"
  | "newFollower"
  | "message"
  | "mention"
  | "mediaLike"
  | "mediaComment"
  | "announcement"
  | "hostedAgain"
  | "stillComing"
  | "guestNews"
  | "job"
  | "doorAlert"
  | "farewellNotes";

/** News that can be switched off. Answers to your own requests always arrive. */
export type NewsKind = "hosting" | "going" | "friends" | "memories" | "nearby";

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  imageUrl: string | null;
  /** Deep-link payload. */
  data: {
    eventId?: string;
    chatId?: string;
    userId?: string;
    mediaId?: string;
    requestId?: string;
    /** Who it is about, when a tap leads somewhere else. */
    byId?: string;
  };
  read: boolean;
  createdAt: number;
}

// ---------------------------------------------------------------------------
// Live event extras
// ---------------------------------------------------------------------------

export interface EventAnnouncement {
  id: string;
  eventId: string;
  hostId: string;
  text: string;
  /** Pinned announcements float to the top of live mode. */
  pinned: boolean;
  createdAt: number;
}

export interface EventPoll {
  id: string;
  eventId: string;
  createdBy: string;
  question: string;
  options: { id: string; label: string; votes: number }[];
  /** userId -> optionId */
  votedBy: Record<string, string>;
  closesAt: number | null;
  createdAt: number;
}

export interface LiveReaction {
  id: string;
  eventId: string;
  userId: string;
  emoji: string;
  createdAt: number;
}

// ---------------------------------------------------------------------------
// Reports & safety
// ---------------------------------------------------------------------------

/** Someone this person has blocked, as they looked then. */
export interface BlockedPerson {
  userId: string;
  displayName: string;
  handle: string;
  avatarUrl: string | null;
  blockedAt: number;
}

export type ReportReason =
  | "spam"
  | "harassment"
  | "unsafe"
  | "fake"
  | "inappropriateContent"
  | "underage"
  | "other";

/** A phone's locked screen shows a ping, so these say less than the inbox. */
export interface PingSettings {
  parties: boolean;
  requests: boolean;
  messages: boolean;
}

// ---------------------------------------------------------------------------
// The key: still coming, which bell, codes
// ---------------------------------------------------------------------------

/** One guest's answer to "Still coming?". */
export interface GuestKey {
  userId: string;
  answer: "coming" | "cant" | null;
  /** How many friends they still bring. */
  plusOnes: number;
  answeredAt: number | null;
  /** The host asked once more. */
  askedAgainAt: number | null;
}

/** For whoever has the address. */
export interface EntryInfo {
  bell: string | null;
  floor: string | null;
  hint: string | null;
  exit: string | null;
}

/** A code that lets people in. */
export interface Invite {
  code: string;
  eventId: string;
  /** Made by the host, or for a friend a guest brings. */
  kind: "host" | "plusOne";
  fromId: string;
  fromName: string;
  guestId: string | null;
  label: string | null;
  maxUses: number;
  usedBy: string[];
  closed: boolean;
  createdAt: number;
}

/** What someone with a code sees before they use it. */
export interface InvitePreview {
  code: string;
  eventId: string;
  title: string;
  startsAt: number;
  timezone: string | null;
  area: string;
  hostName: string;
  coverUrl: string | null;
  minAge: number | null;
  kind: Invite["kind"];
  fromName: string;
  /** Full: using it asks the host instead. */
  problem: "already-in" | "age-needed" | "too-young" | "full" | null;
}

// ---------------------------------------------------------------------------
// The door
// ---------------------------------------------------------------------------

export interface DoorTeam {
  /** Guests the host chose, three at most. Hosts are always on the door. */
  people: string[];
  /** Who said "I'm watching the door", and when. */
  watching: Record<string, number>;
}

/** Someone is downstairs. */
export interface Ring {
  userId: string;
  plusOnes: number;
  at: number;
  /** Five a night. */
  count: number;
  status: "waiting" | "taken" | "in";
  takenBy: string | null;
}

/** "It's not them." For hosts only. */
export interface DoorAlert {
  userId: string;
  by: string;
  at: number;
}

// ---------------------------------------------------------------------------
// The end of the night
// ---------------------------------------------------------------------------

export interface LiveNow {
  checkedIn: number;
  /** Of those, who is at a Tipsy party for the first time. */
  newHere: number;
}

/** Three songs left. */
export interface Ending {
  songsLeft: number;
  /** To vote for as the last song. */
  options: { id: string; label: string }[];
  /** How to get home, or a goodbye. */
  line: string | null;
  tally: Record<string, number>;
  winnerId: string | null;
  startedAt: number;
}

export interface SongVote {
  userId: string;
  optionId: string;
  at: number;
}

// ---------------------------------------------------------------------------
// Party games
// ---------------------------------------------------------------------------

export type GameKind = "truth" | "never" | "likely" | "rather" | "kings" | "phone";

/** One table at a party at a time. The cards come from `seed` and `round`: `src/utils/games.ts`. */
export interface Game {
  kind: GameKind;
  /** What "take one" means: a sip, or a point. */
  sips: boolean;
  seed: number;
  /** 0 while people sit down. */
  round: number;
  /** "show" once the answers are counted, or the phone went off. */
  phase: "ask" | "show";
  turnId: string | null;
  choice: "truth" | "dare" | null;
  /** By answer, "a" and "b" or a player. */
  tally: Record<string, number>;
  players: string[];
  /** Starts the rounds. Their phone counts. */
  dealerId: string;
  startedAt: number;
  roundAt: number;
}

/** Secret: for whoever gave it and for the dealer's phone. */
export interface GameAnswer {
  userId: string;
  round: number;
  /** "a" is "I have". In "most likely to" it is a player. */
  choice: string;
  at: number;
}

/** What I told the app before it may send me to somebody. Nobody else can read it. */
export type MyMeeting = Pick<MeetPlayer, "in" | "as" | "wish" | "clue" | "lookingAt" | "nobody" | "lights">;

/** A thank-you that waits for the morning. Only its writer sees it until then. */
export interface Farewell {
  note: string;
  deliverAt: number;
}

export interface FarewellNote {
  userId: string;
  user: { displayName: string; handle: string; avatarUrl: string | null };
  note: string;
  at: number;
  answeredAt: number | null;
}

/** The page behind the note in the lift. It says nothing about who or where. */
export interface NeighbourNote {
  token: string;
  startsAt: number;
  endsAt: number;
  answer: "down" | "five" | null;
  seenAt: number | null;
  mutedUntil: number | null;
  closed: boolean;
}

export interface NeighbourSignal {
  id: string;
  /** A bit loud, or far too loud. */
  kind: "bit" | "far";
  at: number;
}
