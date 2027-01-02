/**
 * The part of the backend contract behind the features of docs/renewal/FEATURES.md:
 * the key, the door, codes, jobs, the end of the night and the neighbours.
 * Who may read and write what: docs/renewal/DATA.md.
 */
import type {
  DoorAlert,
  DoorTeam,
  Ending,
  Game,
  GameAnswer,
  GameKind,
  EntryInfo,
  Farewell,
  FarewellNote,
  GuestKey,
  GuestRecord,
  HostReview,
  Invite,
  InvitePreview,
  JobKind,
  LiveNow,
  MyMeeting,
  NeighbourNote,
  NeighbourSignal,
  PingSettings,
  PlusOneStatus,
  Ring,
  SongVote,
} from "@/types/models";
import type { Meet, MeetMove, MeetStreet } from "@/utils/meetRoom";
import type { OnError, Unsubscribe } from "./types";

type Listen<T> = (value: T) => void;

export interface FeatureApi {
  // -- pings on a locked phone -----------------------------------------------
  getPingSettings(userId: string): Promise<PingSettings>;
  setPingSettings(userId: string, patch: Partial<PingSettings>): Promise<void>;
  /** This phone gets pings. Safe to repeat. The oldest of more than ten drops out. */
  addPushToken(userId: string, token: string): Promise<void>;
  /** Before signing out, or the next person here gets them. */
  removePushToken(userId: string, token: string): Promise<void>;

  // -- requests ----------------------------------------------------------------
  /** The guest sees that somebody looked. Once per request. */
  markRequestSeen(requestId: string): Promise<void>;
  /** "I can't make it." The place is free at once, and they may ask again. */
  leaveParty(eventId: string, userId: string): Promise<void>;
  /** Once in. Null gives it back, also after the host said yes. */
  offerJob(eventId: string, userId: string, job: JobKind | null): Promise<void>;
  /** The host says yes to an offer, or takes the job back. */
  giveJob(requestId: string, give: boolean): Promise<void>;

  // -- still coming? -------------------------------------------------------------
  subscribeMyKey(eventId: string, userId: string, cb: Listen<GuestKey | null>, onError?: OnError): Unsubscribe;
  /** Everyone's answers, for hosts. A guest without a row hasn't answered. */
  subscribeKeys(eventId: string, cb: Listen<GuestKey[]>, onError?: OnError): Unsubscribe;
  /** Opens the address. Only during the key hour. */
  confirmComing(eventId: string, userId: string, plusOnes: number): Promise<void>;
  /** Host, once per guest. */
  askAgain(eventId: string, userId: string): Promise<void>;

  // -- which bell ------------------------------------------------------------------
  /** Null for whoever can't see the address, and when there is nothing to say. */
  getEntryInfo(eventId: string): Promise<EntryInfo | null>;
  setEntryInfo(eventId: string, info: EntryInfo | null): Promise<void>;

  // -- the door ----------------------------------------------------------------------
  subscribeDoor(eventId: string, cb: Listen<DoorTeam>, onError?: OnError): Unsubscribe;
  /** Host. Three guests at most. */
  setDoorPeople(eventId: string, userIds: string[]): Promise<void>;
  watchDoor(eventId: string, userId: string, watching: boolean): Promise<void>;
  /** "I'm downstairs." From an hour before the start, once a minute, five times a night. */
  ringDoor(eventId: string, userId: string, plusOnes: number): Promise<void>;
  subscribeMyRing(eventId: string, userId: string, cb: Listen<Ring | null>, onError?: OnError): Unsubscribe;
  /** For everyone on the door, longest waiting first. */
  subscribeRings(eventId: string, cb: Listen<Ring[]>, onError?: OnError): Unsubscribe;
  /** "I'll get it." The first one has it. */
  takeRing(eventId: string, guestId: string, userId: string): Promise<void>;
  /** "It's them." Also checks them in. */
  letIn(eventId: string, guestId: string): Promise<void>;
  /** "It's not them." Only the hosts hear it. */
  notThem(eventId: string, guestId: string, userId: string): Promise<void>;
  subscribeDoorAlerts(eventId: string, cb: Listen<DoorAlert[]>, onError?: OnError): Unsubscribe;

  // -- codes ---------------------------------------------------------------------------
  /** Host. For one person, or up to ten. Works until the party is over. */
  createInvite(eventId: string, label: string | null, maxUses: number): Promise<string>;
  subscribeInvites(eventId: string, cb: Listen<Invite[]>, onError?: OnError): Unsubscribe;
  closeInvite(code: string): Promise<void>;
  /** Ten wrong codes an hour. */
  lookUpInvite(code: string): Promise<InvitePreview>;
  /** On the guest list, or "pending" when the party is full. */
  takeKey(code: string): Promise<{ eventId: string; status: "approved" | "pending" }>;
  /** One of the friends you bring. "keySent" answers with their own code. */
  setPlusOne(eventId: string, guestId: string, status: Exclude<PlusOneStatus, "keyUsed">): Promise<string | null>;

  // -- the end of the night ---------------------------------------------------------------
  subscribeLiveNow(eventId: string, cb: Listen<LiveNow>, onError?: OnError): Unsubscribe;
  subscribeEnding(eventId: string, cb: Listen<Ending | null>, onError?: OnError): Unsubscribe;
  /** Host. "Three songs left." Not in the first hour. */
  startEnding(eventId: string, songs: string[], line: string | null): Promise<void>;
  /** "Not yet." Possible for two minutes. */
  undoEnding(eventId: string): Promise<void>;
  /** One song less. With the last one comes the result: `tallyOf` in src/utils/night.ts. */
  nextSong(eventId: string, result?: { tally: Record<string, number>; winnerId: string | null }): Promise<void>;
  voteLastSong(eventId: string, userId: string, optionId: string): Promise<void>;
  subscribeMySongVote(eventId: string, userId: string, cb: Listen<SongVote | null>, onError?: OnError): Unsubscribe;
  /** For the host's phone, which does the counting. */
  subscribeSongVotes(eventId: string, cb: Listen<SongVote[]>, onError?: OnError): Unsubscribe;
  /** Ends the party now. */
  closeNight(eventId: string): Promise<void>;

  // -- party games ------------------------------------------------------------------------
  subscribeGame(eventId: string, cb: Listen<Game | null>, onError?: OnError): Unsubscribe;
  /** Opens the table with me at it, as the dealer. Refused while another game is on. */
  startGame(eventId: string, userId: string, kind: GameKind, sips: boolean): Promise<void>;
  sitDown(eventId: string, userId: string): Promise<void>;
  /** If the dealer leaves, the next one deals. The last one to leave ends the game. */
  leaveTable(eventId: string, userId: string): Promise<void>;
  /** Dealer. `turnId` comes from `nextTurn` in src/utils/games.ts. */
  nextRound(eventId: string, round: number, turnId: string | null): Promise<void>;
  /** Dealer. What `gameTally` counted. */
  showRound(eventId: string, tally: Record<string, number>): Promise<void>;
  /** Whoever the bottle points at. */
  chooseTruth(eventId: string, choice: "truth" | "dare"): Promise<void>;
  answerRound(eventId: string, userId: string, round: number, choice: string): Promise<void>;
  subscribeMyAnswer(eventId: string, userId: string, cb: Listen<GameAnswer | null>, onError?: OnError): Unsubscribe;
  /** For the dealer's phone, which does the counting. */
  subscribeAnswers(eventId: string, cb: Listen<GameAnswer[]>, onError?: OnError): Unsubscribe;
  /** The dealer and the hosts, or anyone once it has been quiet for ten minutes. */
  endGame(eventId: string): Promise<void>;

  // -- meeting people ---------------------------------------------------------------------
  /** What I told the app, or null before I joined. */
  subscribeMyMeeting(eventId: string, userId: string, cb: Listen<MyMeeting | null>, onError?: OnError): Unsubscribe;
  /** What is going on between me and others, and what came of it. Whatever ended early isn't in it. */
  subscribeMeets(eventId: string, userId: string, cb: Listen<Meet[]>, onError?: OnError): Unsubscribe;
  /** Who plays, and how many windows are on. Refused ("forbidden") where the backend is older than this feature. */
  subscribeStreet(eventId: string, cb: Listen<MeetStreet | null>, onError?: OnError): Unsubscribe;
  /** Everything somebody can do here. What may be done is decided in `src/utils/meetRoom.ts`. */
  meet(eventId: string, userId: string, move: MeetMove): Promise<void>;

  // -- how it was -------------------------------------------------------------------------
  /** What I said about this party, or null. "soon": this backend doesn't know reviews yet. */
  getMyReview(eventId: string, userId: string): Promise<HostReview | null | "soon">;
  /** Only for who checked in, until five days after. Again changes it. Who may is in `src/utils/reviews.ts`. */
  reviewParty(eventId: string, userId: string, review: Pick<HostReview, "again" | "good">): Promise<void>;
  /** Host: to how many parties everybody who asked really came, by user id. */
  subscribeRecords(eventId: string, cb: Listen<Record<string, GuestRecord>>, onError?: OnError): Unsubscribe;

  // -- thank-yous ------------------------------------------------------------------------------
  getFarewell(eventId: string, userId: string): Promise<Farewell | null>;
  /** Arrives the next morning with everyone else's. Again changes the text. */
  leaveFarewell(eventId: string, userId: string, note: string): Promise<void>;
  takeBackFarewell(eventId: string, userId: string): Promise<void>;
  /** Host. */
  subscribeFarewellNotes(eventId: string, cb: Listen<FarewellNote[]>, onError?: OnError): Unsubscribe;
  markNoteAnswered(eventId: string, userId: string): Promise<void>;
  deleteFarewellNote(eventId: string, userId: string): Promise<void>;

  // -- the neighbours ----------------------------------------------------------------------------
  /** Host: the page behind the note that hangs in the lift now, or null. */
  subscribeLiftNote(eventId: string, cb: Listen<NeighbourNote | null>, onError?: OnError): Unsubscribe;
  /** A new note, with a new token. The old one stops working. */
  createLiftNote(eventId: string): Promise<string>;
  subscribeNeighbourSignals(token: string, cb: Listen<NeighbourSignal[]>, onError?: OnError): Unsubscribe;
  /** "We turned it down", or "Five more minutes". */
  answerNeighbours(token: string, answer: "down" | "five"): Promise<void>;
  /** Half an hour at most. Null listens again. */
  muteNeighbours(token: string, until: number | null): Promise<void>;
  closeLiftNote(token: string): Promise<void>;
  /** What a neighbour sees. Needs no account. */
  subscribeNeighbourNote(token: string, cb: Listen<NeighbourNote | null>, onError?: OnError): Unsubscribe;
  /** From the neighbour. Once in ten minutes, and "bit" can still become "far". */
  sendNeighbourSignal(token: string, kind: NeighbourSignal["kind"]): Promise<void>;
}

/** In files of its own: `demoMeet.ts` and `firebaseMeet.ts`. */
export type ReviewApi = Pick<FeatureApi, "getMyReview" | "reviewParty" | "subscribeRecords">;
export type MeetApi = Pick<FeatureApi, "subscribeMyMeeting" | "subscribeMeets" | "subscribeStreet" | "meet">;
