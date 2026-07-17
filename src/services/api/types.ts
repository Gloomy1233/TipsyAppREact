import type {
  AppNotification,
  Chat,
  EventAnnouncement,
  EventCategory,
  EventMember,
  EventPoll,
  EventRequest,
  Friendship,
  GeoPointLite,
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

export interface SignUpInput {
  email: string;
  password: string;
  displayName: string;
  handle: string;
  role: UserProfile["role"];
  age: number | null;
  interests: string[];
}

export interface DiscoveryFilters {
  categories?: EventCategory[];
  music?: MusicGenre[];
  /** 0 = unlimited */
  maxDistanceKm?: number;
  from?: number;
  to?: number;
  visibility?: "all" | "public" | "private";
  freeOnly?: boolean;
  friendsAttending?: boolean;
  query?: string;
}

export interface CreateEventInput {
  title: string;
  description: string;
  category: EventCategory;
  coverUrl: string | null;
  startsAt: number;
  endsAt: number;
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
}

export interface SendMessageInput {
  chatId: string;
  text: string;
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

/**
 * Backend contract used by the entire app.
 * Implemented by `demoApi` (bundled, zero-config) and `firebaseApi`.
 */
export interface TipsyApi {
  // -- auth ----------------------------------------------------------------
  onAuthChanged(cb: (userId: string | null) => void): Unsubscribe;
  signIn(email: string, password: string): Promise<string>;
  signUp(input: SignUpInput): Promise<string>;
  signOut(): Promise<void>;
  /** Instant demo session (demo backend only; throws on firebase). */
  signInAsDemo(): Promise<string>;

  // -- users ---------------------------------------------------------------
  getProfile(userId: string): Promise<UserProfile | null>;
  subscribeProfile(
    userId: string,
    cb: (profile: UserProfile | null) => void,
  ): Unsubscribe;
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
        | "age"
      >
    >,
  ): Promise<void>;
  searchUsers(query: string): Promise<UserProfile[]>;
  isHandleAvailable(handle: string): Promise<boolean>;

  // -- events ----------------------------------------------------------------
  listDiscoveryEvents(
    center: GeoPointLite | null,
    filters: DiscoveryFilters,
  ): Promise<TipsyEvent[]>;
  listFeaturedEvents(center: GeoPointLite | null): Promise<TipsyEvent[]>;
  getEvent(eventId: string): Promise<TipsyEvent | null>;
  subscribeEvent(
    eventId: string,
    cb: (event: TipsyEvent | null) => void,
  ): Unsubscribe;
  createEvent(hostId: string, input: CreateEventInput): Promise<string>;
  updateEvent(
    eventId: string,
    patch: Partial<CreateEventInput> & { status?: TipsyEvent["status"] },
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
  ): Promise<void>;
  cancelJoinRequest(eventId: string, userId: string): Promise<void>;
  respondToRequest(
    requestId: string,
    decision: Extract<RequestStatus, "approved" | "rejected" | "blocked">,
  ): Promise<void>;
  subscribeEventRequests(
    eventId: string,
    cb: (requests: EventRequest[]) => void,
  ): Unsubscribe;
  subscribeMyRequests(
    userId: string,
    cb: (requests: EventRequest[]) => void,
  ): Unsubscribe;
  subscribeMembers(
    eventId: string,
    cb: (members: EventMember[]) => void,
  ): Unsubscribe;
  checkIn(eventId: string, userId: string): Promise<void>;

  // -- chats -------------------------------------------------------------------
  subscribeChats(userId: string, cb: (chats: Chat[]) => void): Unsubscribe;
  subscribeMessages(
    chatId: string,
    cb: (messages: Message[]) => void,
  ): Unsubscribe;
  sendMessage(senderId: string, input: SendMessageInput): Promise<void>;
  markChatRead(chatId: string, userId: string): Promise<void>;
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
  subscribeEventMedia(
    eventId: string,
    cb: (media: MediaItem[]) => void,
  ): Unsubscribe;
  uploadMedia(ownerId: string, input: UploadMediaInput): Promise<string>;
  deleteMedia(mediaId: string): Promise<void>;
  toggleMediaLike(mediaId: string, userId: string): Promise<void>;
  listMediaComments(mediaId: string): Promise<MediaComment[]>;
  addMediaComment(
    mediaId: string,
    userId: string,
    text: string,
  ): Promise<void>;

  // -- stories ---------------------------------------------------------------
  subscribeStories(userId: string, cb: (stories: Story[]) => void): Unsubscribe;
  postStory(
    ownerId: string,
    input: { localUri: string; kind: Story["kind"]; eventId: string | null },
  ): Promise<void>;
  markStoryViewed(storyId: string, userId: string): Promise<void>;
  deleteStory(storyId: string, userId: string): Promise<void>;

  // -- social ---------------------------------------------------------------
  subscribeFriendships(
    userId: string,
    cb: (friendships: Friendship[]) => void,
  ): Unsubscribe;
  sendFriendRequest(fromId: string, toId: string): Promise<void>;
  respondFriendRequest(
    friendshipId: string,
    accept: boolean,
  ): Promise<void>;
  removeFriend(friendshipId: string): Promise<void>;

  // -- notifications ----------------------------------------------------------
  subscribeNotifications(
    userId: string,
    cb: (notifications: AppNotification[]) => void,
  ): Unsubscribe;
  markNotificationRead(notificationId: string): Promise<void>;
  markAllNotificationsRead(userId: string): Promise<void>;

  // -- live event extras -------------------------------------------------------
  subscribeAnnouncements(
    eventId: string,
    cb: (items: EventAnnouncement[]) => void,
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
    targetType: "user" | "event" | "media" | "message",
    targetId: string,
    reason: ReportReason,
    details: string | null,
  ): Promise<void>;
}
