import type { When } from "@/utils/when";
import type { FeatureApi } from "./featureTypes";
import type {
  AppNotification,
  BlockedPerson,
  Chat,
  EntryInfo,
  EventAnnouncement,
  EventCategory,
  EventMember,
  EventPoll,
  EventRequest,
  Friendship,
  GeoPointLite,
  JobKind,
  LiveReaction,
  MediaComment,
  MediaItem,
  Message,
  MusicGenre,
  ReportReason,
  RequestStatus,
  Story,
  TipsyEvent,
  UserProfile,
} from "@/types/models";

export type Unsubscribe = () => void;
/** The listener stopped: no access, or the server refused. It doesn't restart by itself. */
export type OnError = (error: Error) => void;

export interface ProfileInput {
  displayName: string;
  handle: string;
  role: UserProfile["role"];
  /** Kept private. Everyone else sees the age. */
  birthDate: number | null;
  interests: string[];
}

export interface SignUpInput extends ProfileInput {
  email: string;
  password: string;
}

export interface DiscoveryFilters {
  categories?: EventCategory[];
  music?: MusicGenre[];
  /** 0 = unlimited */
  maxDistanceKm?: number;
  when?: When;
  visibility?: "all" | "public" | "private";
  freeOnly?: boolean;
  query?: string;
}

export interface CreateEventInput {
  title: string;
  description: string;
  category: EventCategory;
  coverUrl: string | null;
  coverVideoUrl: string | null;
  startsAt: number;
  endsAt: number;
  /** Where the party is, e.g. "Europe/Athens". */
  timezone: string;
  capacity: number;
  minAge: number | null;
  rules: string[];
  amenities: TipsyEvent["amenities"];
  music: MusicGenre[];
  playlistUrl: string | null;
  dressCode: string | null;
  entry: TipsyEvent["entry"];
  visibility: TipsyEvent["visibility"];
  exactLocation: GeoPointLite;
  address: string;
  city: string;
  postalCode: string;
  areaLabel: string;
  hiddenUntilApproved: boolean;
  tags: string[];
  /** The party this one follows. Its guests hear about the new one. */
  previous: TipsyEvent["previous"];
  /** Left out: guests have the address right after approval. */
  keyHour?: TipsyEvent["keyHour"];
  jobs?: TipsyEvent["jobs"];
  /** What this party does without. Left out: nothing. */
  off?: TipsyEvent["off"];
  /** Later through `setEntryInfo`. */
  entryInfo?: EntryInfo | null;
}

/** What a guest can add when they ask for a spot. */
export interface JoinExtras {
  knock?: number[] | null;
  /** First names of all the friends they bring, or none. */
  guests?: string[];
  guestsOldEnough?: boolean | null;
  job?: JobKind | null;
}

export interface SendMessageInput {
  chatId: string;
  text?: string;
  type?: Message["type"];
  mediaUrl?: string | null;
  mediaAspectRatio?: number | null;
  replyTo?: Message["replyTo"];
}

export interface UploadMediaInput {
  eventId: string;
  localUri: string;
  kind: MediaItem["kind"];
  caption: string | null;
  aspectRatio: number;
}

export interface UploadOptions {
  /** 0 to 1. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/**
 * Backend contract used by the entire app.
 * Implemented by `demoApi` (bundled, zero-config) and `firebaseApi`.
 */
export interface TipsyApi extends FeatureApi {
  // -- auth ----------------------------------------------------------------
  onAuthChanged(cb: (userId: string | null) => void): Unsubscribe;
  signIn(email: string, password: string): Promise<string>;
  signUp(input: SignUpInput): Promise<string>;
  /** The second half of signing up, also for an account where it once failed. */
  createProfile(userId: string, input: ProfileInput): Promise<void>;
  signOut(): Promise<void>;
  /** Emails a link to choose a new password. Never says whether the account exists. */
  sendPasswordReset(email: string): Promise<void>;
  /** Instant demo session (demo backend only; throws on firebase). */
  signInAsDemo(): Promise<string>;

  // -- users ---------------------------------------------------------------
  getProfile(userId: string): Promise<UserProfile | null>;
  subscribeProfile(
    userId: string,
    cb: (profile: UserProfile | null) => void,
    onError?: OnError,
  ): Unsubscribe;
  /** Local avatar and cover files are uploaded first. */
  updateProfile(
    userId: string,
    patch: Partial<
      Pick<
        UserProfile,
        | "displayName"
        | "bio"
        | "avatarUrl"
        | "coverUrl"
        | "interests"
        | "socialLinks"
        | "settings"
        | "role"
      >
    >,
  ): Promise<void>;
  /**
   * Removes the account and what the person made, and calls off the parties they
   * host. Can't be undone.
   */
  deleteAccount(userId: string): Promise<void>;
  /** Your own only. */
  getBirthDate(userId: string): Promise<number | null>;
  /** Can be set once. */
  setBirthDate(userId: string, birthDate: number): Promise<void>;
  /** People who want to be found. */
  searchUsers(query: string): Promise<UserProfile[]>;
  isHandleAvailable(handle: string): Promise<boolean>;

  // -- events ----------------------------------------------------------------
  /**
   * Parties that aren't over, live ones first. `maxDistanceKm` 0 or no center:
   * everywhere. Other filters: `filterEvents` in src/utils/eventFilters.ts.
   */
  listDiscoveryEvents(
    center: GeoPointLite | null,
    maxDistanceKm: number,
  ): Promise<TipsyEvent[]>;
  getEvent(eventId: string): Promise<TipsyEvent | null>;
  subscribeEvent(
    eventId: string,
    cb: (event: TipsyEvent | null) => void,
    onError?: OnError,
  ): Unsubscribe;
  createEvent(hostId: string, input: CreateEventInput): Promise<string>;
  updateEvent(
    eventId: string,
    patch: Partial<Omit<CreateEventInput, "previous" | "entryInfo">> & { status?: TipsyEvent["status"] },
  ): Promise<void>;
  cancelEvent(eventId: string): Promise<void>;
  listEventsHostedBy(userId: string): Promise<TipsyEvent[]>;
  listEventsAttending(userId: string): Promise<TipsyEvent[]>;

  // -- requests / membership -------------------------------------------------
  requestToJoin(
    eventId: string,
    userId: string,
    message: string | null,
    plusOnes: number,
    extras?: JoinExtras,
  ): Promise<void>;
  cancelJoinRequest(eventId: string, userId: string): Promise<void>;
  /**
   * Refused when the guests don't fit. "blocked" also removes an approved guest.
   * "released" takes back the place of one who didn't answer: they may ask again.
   * `withJob` gives them the job they offered to do, together with the yes.
   */
  respondToRequest(
    requestId: string,
    decision: Extract<RequestStatus, "approved" | "rejected" | "blocked"> | "released",
    options?: { withJob?: boolean },
  ): Promise<void>;
  subscribeEventRequests(
    eventId: string,
    cb: (requests: EventRequest[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  subscribeMyRequests(
    userId: string,
    cb: (requests: EventRequest[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  /** Your own place on the guest list, or null. */
  subscribeMyMembership(
    eventId: string,
    userId: string,
    cb: (member: EventMember | null) => void,
    onError?: OnError,
  ): Unsubscribe;
  /** The guest list. Only for people who are in. */
  subscribeMembers(
    eventId: string,
    cb: (members: EventMember[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  checkIn(eventId: string, userId: string): Promise<void>;

  // -- chats -------------------------------------------------------------------
  subscribeChats(
    userId: string,
    cb: (chats: Chat[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  /** The newest `count` messages, oldest first. */
  subscribeMessages(
    chatId: string,
    count: number,
    cb: (messages: Message[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  /** The message shows at once. The promise settles when the server has it, so offline it waits. */
  sendMessage(senderId: string, input: SendMessageInput): Promise<void>;
  markChatRead(chatId: string, userId: string): Promise<void>;
  /** A muted chat sends no notifications and isn't counted on the Chats tab. */
  setChatMuted(chatId: string, userId: string, muted: boolean): Promise<void>;
  setTyping(chatId: string, userId: string, typing: boolean): Promise<void>;
  ensureDmChat(userId: string, otherUserId: string): Promise<string>;
  getChat(chatId: string): Promise<Chat | null>;
  toggleMessageReaction(
    chatId: string,
    messageId: string,
    userId: string,
    emoji: string,
  ): Promise<void>;

  // -- media ---------------------------------------------------------------
  /** The newest `count` photos and videos. */
  subscribeEventMedia(
    eventId: string,
    count: number,
    cb: (media: MediaItem[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  getMedia(mediaId: string): Promise<MediaItem | null>;
  uploadMedia(
    ownerId: string,
    input: UploadMediaInput,
    options?: UploadOptions,
  ): Promise<string>;
  deleteMedia(mediaId: string): Promise<void>;
  toggleMediaLike(mediaId: string, userId: string): Promise<void>;
  listMediaComments(mediaId: string): Promise<MediaComment[]>;
  addMediaComment(
    mediaId: string,
    userId: string,
    text: string,
  ): Promise<void>;

  // -- stories ---------------------------------------------------------------
  subscribeStories(
    userId: string,
    cb: (stories: Story[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  postStory(
    ownerId: string,
    input: { localUri: string; kind: Story["kind"]; eventId: string | null },
    options?: UploadOptions,
  ): Promise<void>;
  markStoryViewed(storyId: string, userId: string): Promise<void>;
  deleteStory(storyId: string, userId: string): Promise<void>;

  // -- social ---------------------------------------------------------------
  subscribeFriendships(
    userId: string,
    cb: (friendships: Friendship[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  sendFriendRequest(fromId: string, toId: string): Promise<void>;
  respondFriendRequest(
    friendshipId: string,
    accept: boolean,
  ): Promise<void>;
  removeFriend(friendshipId: string): Promise<void>;
  /** People you blocked, newest first. */
  subscribeBlocked(
    userId: string,
    cb: (people: BlockedPerson[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  /** Ends a friendship, and closes requests between the two. */
  blockUser(userId: string, otherId: string): Promise<void>;
  unblockUser(userId: string, otherId: string): Promise<void>;

  // -- notifications ----------------------------------------------------------
  subscribeNotifications(
    userId: string,
    cb: (notifications: AppNotification[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  markNotificationRead(notificationId: string): Promise<void>;
  markAllNotificationsRead(userId: string): Promise<void>;

  // -- live event extras -------------------------------------------------------
  subscribeAnnouncements(
    eventId: string,
    cb: (items: EventAnnouncement[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  postAnnouncement(
    eventId: string,
    hostId: string,
    text: string,
    pinned: boolean,
  ): Promise<void>;
  subscribeLiveReactions(
    eventId: string,
    cb: (reaction: LiveReaction) => void,
  ): Unsubscribe;
  sendLiveReaction(
    eventId: string,
    userId: string,
    emoji: string,
  ): Promise<void>;
  subscribePolls(
    eventId: string,
    cb: (polls: EventPoll[]) => void,
    onError?: OnError,
  ): Unsubscribe;
  createPoll(
    eventId: string,
    userId: string,
    question: string,
    options: string[],
  ): Promise<void>;
  votePoll(
    eventId: string,
    pollId: string,
    userId: string,
    optionId: string,
  ): Promise<void>;

  // -- safety -------------------------------------------------------------------
  submitReport(
    reporterId: string,
    targetType: "user" | "event" | "media" | "message" | "story" | "note",
    targetId: string,
    reason: ReportReason,
    details: string | null,
  ): Promise<void>;
}
