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
  stats: {
    hosted: number;
    attended: number;
    followers: number;
    following: number;
    rating: number; // 0..5 host rating
    ratingCount: number;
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
  createdAt: number;
  updatedAt: number;
}

/** A copy, because the guests of the next party may not be able to read the earlier one. */
export interface PreviousParty {
  id: string;
  title: string;
  startsAt: number;
  /** Guests of the new party may look at the photos of this one. */
  albumShared: boolean;
}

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
  | "hostedAgain";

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
