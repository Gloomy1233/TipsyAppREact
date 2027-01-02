/**
 * The demo backend of the key, the door, codes, jobs, the end of the night and
 * the neighbours. Refuses what the rules and functions refuse.
 */
import { copy } from "@/copy";
import type { AppNotification, EventRequest, Game, JobKind, TipsyEvent, UserProfile } from "@/types/models";
import { deriveEventState, placesLeft } from "@/utils/eventState";
import { gameTally, isAsked, isQuiet, nextTurn } from "@/utils/games";
import { inKeyHour, jobTimes, morningAfter, signalSlot } from "@/utils/night";
import { AppError } from "../errors";
import {
  assertCanConfirm,
  assertCanPlay,
  assertCanRing,
  assertCanSit,
  assertCanStartEnding,
  assertCanThank,
  cleanCode,
  newGame,
  refusal,
  UNDO_MS,
  withoutPlayer,
} from "./checks";
import type { Topic } from "./demoApi";
import { createDemoMeet } from "./demoMeet";
import { createDemoReviews } from "./demoReviews";
import type { FeatureApi } from "./featureTypes";
import { NOTHING_EXTRA, cameTo, type DemoDb } from "./seed";
import type { Unsubscribe } from "./types";

/** What this file needs from the demo's database. */
export interface DemoTools {
  db: () => DemoDb;
  me: () => string | null;
  on: (topic: Topic, fn: () => void) => Unsubscribe;
  notify: (...topics: Topic[]) => void;
  /** Without saving: for what the others do by themselves. */
  tell: (...topics: Topic[]) => void;
  wait: (ms?: number) => Promise<unknown>;
  uid: () => string;
  eventOf: (id: string) => TipsyEvent | undefined;
  getUser: (id: string) => UserProfile;
  userSnap: (u: UserProfile) => { displayName: string; handle: string; avatarUrl: string | null };
  isHost: (event: TipsyEvent, userId: string | null) => boolean;
  isInside: (event: TipsyEvent, userId: string | null) => boolean;
  keyTurned: (event: TipsyEvent, userId: string | null) => boolean;
  blockedBetween: (a: string | null, b: string | null) => boolean;
  addGuest: (
    event: TipsyEvent,
    userId: string,
    how: { plusOnes: number; places: number; job?: JobKind | null },
  ) => void;
  removeGuest: (event: TipsyEvent, request: EventRequest) => void;
  pushNotification: (n: Omit<AppNotification, "id" | "read" | "createdAt">) => void;
  tellHosts: (
    event: TipsyEvent,
    type: AppNotification["type"],
    title: string,
    body: string,
    by: UserProfile,
  ) => void;
}

/** The same words as when a function says no. */
export const refuse = (reason: string, left?: number): Error =>
  refusal(reason, left) ?? new AppError(copy.errors.thatDidntWorkGive);

const NO_ACCESS = () => new AppError(copy.errors.youDontHaveAccess, "forbidden");
const first = (name: string) => name.split(" ")[0];
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** While its host counts heads, one guest after the other answers. */
const ANSWERING = "e_host_heads";
const ANSWER_EVERY_MS = 6000;
/** Here nobody comes down. */
const UNANSWERED = "e_door_silent";
/** Here the guests vote for the last song, one a second. */
const VOTING = "e_host_late";
/** The dealer of this game went home with it. */
const QUIET_TABLE = "e_job_now";

export function createDemoFeatures(t: DemoTools): FeatureApi {
  const { on, notify, tell, wait } = t;
  let lastMove = 0;
  const rowId = (eventId: string, userId: string) => `${eventId}_${userId}`;
  const byId = <T extends { id: string }>(rows: T[], id: string) => rows.find((row) => row.id === id);

  const party = (eventId: string) => {
    const event = t.eventOf(eventId);
    if (!event) throw refuse("no-event");
    return event;
  };
  const isOver = (event: TipsyEvent) => ["ended", "cancelled"].includes(deriveEventState(event));
  const mustHost = (event: TipsyEvent) => {
    if (!t.isHost(event, t.me())) throw NO_ACCESS();
  };
  const memberOf = (eventId: string, userId: string | null) =>
    t.db().members.find((m) => m.eventId === eventId && m.userId === userId);

  /** "I can't make it." */
  const leave = (event: TipsyEvent, request: EventRequest) => {
    t.removeGuest(event, request);
    Object.assign(request, { status: "cancelled", left: true, answeredAt: Date.now() });
    t.db().keys.push({
      id: request.id,
      eventId: event.id,
      userId: request.userId,
      answer: "cant",
      plusOnes: 0,
      answeredAt: Date.now(),
      askedAgainAt: null,
    });
    const user = t.getUser(request.userId);
    const spots = 1 + request.plusOnes;
    t.tellHosts(
      event,
      "guestNews",
      `${first(user.displayName)} can't make it`,
      `${spots === 1 ? "One spot is" : `${spots} spots are`} free again at ${event.title}.`,
      user,
    );
    notify("requests", "members", "events", "chats", "keys", "door", "invites", "games", "meet");
  };

  /** "I'm coming." */
  const come = (eventId: string, userId: string, plusOnes: number) => {
    const { keys } = t.db();
    const id = rowId(eventId, userId);
    const answer = { answer: "coming" as const, plusOnes, answeredAt: Date.now() };
    const key = byId(keys, id);
    if (key) Object.assign(key, answer);
    else keys.push({ id, eventId, userId, askedAgainAt: null, ...answer });
    notify("keys");
  };

  /** A guest of the demo makes up their mind: this one, or the next who hasn't said anything. */
  const demoGuestAnswers = (eventId: string, userId?: string) => {
    const event = t.eventOf(eventId);
    // Whoever signed out can now be the guest, and answer by hand.
    if (!event || isOver(event) || !inKeyHour(event) || !t.isHost(event, t.me())) return;
    const db = t.db();
    const answered = (r: EventRequest) => Boolean(byId(db.keys, r.id)?.answer);
    const silent = db.requests.filter((r) => r.eventId === eventId && r.status === "approved" && !answered(r));
    const guest = userId ? silent.find((r) => r.userId === userId) : silent[0];
    if (!guest) return;
    if (!userId && silent.length % 4 === 0) leave(event, guest);
    else come(eventId, guest.userId, guest.plusOnes);
  };

  /** Hosts, the guests they chose, and whoever has the door job right now. */
  const isOnDoor = (eventId: string, userId: string | null) => {
    const event = t.eventOf(eventId);
    if (!event || !userId) return false;
    const job = memberOf(eventId, userId)?.job;
    const now = Date.now();
    return (
      t.isHost(event, userId) ||
      Boolean(byId(t.db().doors, eventId)?.people.includes(userId)) ||
      (job?.kind === "door" && job.startsAt <= now && job.endsAt > now)
    );
  };

  /** A listener that is refused as the rules would. */
  const listen = (
    topics: Topic[],
    allowed: () => boolean,
    send: () => void,
    onError?: (error: Error) => void,
  ): Unsubscribe => {
    const offs = topics.map((topic) => on(topic, () => (allowed() ? send() : onError?.(NO_ACCESS()))));
    return () => offs.forEach((off) => off());
  };
  const hosting = (eventId: string) => () => {
    const event = t.eventOf(eventId);
    return Boolean(event && t.isHost(event, t.me()));
  };
  const inside = (eventId: string) => () => {
    const event = t.eventOf(eventId);
    return Boolean(event && t.isInside(event, t.me()));
  };

  const newCode = () =>
    Array.from({ length: 6 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");

  const checkIn = (event: TipsyEvent, userId: string) => {
    const member = memberOf(event.id, userId);
    if (!member || member.checkedInAt) return;
    member.checkedInAt = Date.now();
    if (member.role === "guest") t.getUser(userId).stats.attended += 1;
    notify("members", "users");
  };

  // -- codes ---------------------------------------------------------------------
  const wrongTries: number[] = [];
  const find = (typed: string) => {
    const now = Date.now();
    if (wrongTries.filter((at) => at > now - 3_600_000).length >= 10) throw refuse("too-many-tries");
    const invite = byId(t.db().invites, cleanCode(typed));
    const event = invite && t.eventOf(invite.eventId);
    const me = t.me();
    const request = event && byId(t.db().requests, rowId(event.id, me!));
    if (!invite || !event || request?.status === "blocked" || t.blockedBetween(event.hostId, me)) {
      wrongTries.push(now);
      throw refuse("unknown");
    }
    const isIn = t.isInside(event, me);
    if (!isIn) {
      if (isOver(event)) throw refuse("over");
      if (invite.closed) throw refuse("closed");
      const again = invite.kind === "host" && invite.usedBy.includes(me!);
      if (!again && invite.usedBy.length >= invite.maxUses) throw refuse("used");
    }
    const { age } = t.getUser(me!);
    const ageProblem =
      event.minAge === null ? null : age === null ? ("age-needed" as const) : age < event.minAge ? ("too-young" as const) : null;
    return { invite, event, me: me!, isIn, ageProblem };
  };

  /** The morning's post. On the live backend a function does this. */
  const deliver = (event: TipsyEvent) => {
    const db = t.db();
    const due = db.farewells.filter((f) => f.eventId === event.id && f.deliverAt <= Date.now());
    if (!due.length) return;
    db.farewells = db.farewells.filter((f) => !due.includes(f));
    due.forEach(({ userId, note, deliverAt }) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user || t.blockedBetween(event.hostId, userId)) return;
      db.farewellNotes.push({
        id: rowId(event.id, userId),
        eventId: event.id,
        userId,
        user: t.userSnap(user),
        note,
        at: deliverAt,
        answeredAt: null,
      });
    });
  };

  const push = (userId: string) => {
    const { pings } = t.db();
    const mine = byId(pings, userId) ?? { id: userId, tokens: [], parties: true, requests: true, messages: true };
    if (!pings.includes(mine)) pings.push(mine);
    return mine;
  };

  const noteOf = (token: string) => {
    const note = byId(t.db().liftNotes, token);
    if (!note) throw new AppError(copy.errors.thisIsntThereAnymore);
    return note;
  };

  return {
    ...createDemoMeet(t, listen, inside),
    ...createDemoReviews(t, listen),

    // -- pings -----------------------------------------------------------------------
    async getPingSettings(userId) {
      await wait();
      const { parties, requests, messages } = push(userId);
      return { parties, requests, messages };
    },
    async setPingSettings(userId, patch) {
      await wait();
      Object.assign(push(userId), patch);
      notify("users");
    },
    async addPushToken(userId, token) {
      const mine = push(userId);
      if (!mine.tokens.includes(token)) mine.tokens = [...mine.tokens, token].slice(-10);
      notify("users");
    },
    async removePushToken(userId, token) {
      const mine = push(userId);
      mine.tokens = mine.tokens.filter((x) => x !== token);
      notify("users");
    },

    // -- requests ----------------------------------------------------------------------
    async markRequestSeen(requestId) {
      const request = byId(t.db().requests, requestId);
      if (request?.status !== "pending" || request.seenAt) return;
      mustHost(party(request.eventId));
      request.seenAt = Date.now();
      notify("requests");
    },
    async leaveParty(eventId, userId) {
      await wait(300);
      const event = party(eventId);
      const request = byId(t.db().requests, rowId(eventId, userId));
      if (request?.status === "cancelled") return;
      if (request?.status !== "approved") throw refuse("not-in");
      if (isOver(event)) throw refuse("over");
      leave(event, request);
    },
    async offerJob(eventId, userId, job) {
      await wait();
      const event = party(eventId);
      const request = byId(t.db().requests, rowId(eventId, userId));
      if (request?.status !== "approved") throw refuse("not-in");
      if (job && (request.job || request.jobGiven)) throw NO_ACCESS();
      const given = request.jobGiven && request.job;
      request.job = job;
      if (given) {
        request.jobGiven = false;
        event.jobsTaken = event.jobsTaken.filter((kind) => kind !== given);
        const member = memberOf(eventId, userId);
        if (member) member.job = null;
        const user = t.getUser(userId);
        t.tellHosts(
          event,
          "job",
          `${first(user.displayName)} can't do the job`,
          `Somebody else can take it at ${event.title}. They're still coming.`,
          user,
        );
      }
      notify("requests", "members", "events");
    },
    async giveJob(requestId, give) {
      await wait(300);
      const request = byId(t.db().requests, requestId);
      if (!request) throw refuse("no-request");
      const event = party(request.eventId);
      mustHost(event);
      if (request.status !== "approved") throw refuse("not-in");
      if (isOver(event)) throw refuse("over");
      if (request.jobGiven === give) return;
      const member = memberOf(event.id, request.userId);
      if (give) {
        if (!request.job) throw refuse("no-job");
        const times = jobTimes(event, request.job);
        if (!times || event.jobsTaken.includes(request.job)) throw refuse("job-taken");
        request.jobGiven = true;
        event.jobsTaken = [...event.jobsTaken, request.job];
        if (member) member.job = times;
        t.pushNotification({
          userId: request.userId,
          type: "job",
          title: "You got the job",
          body: `You have a job at ${event.title}. The time is on its page.`,
          imageUrl: event.coverUrl,
          data: { eventId: event.id },
        });
      } else {
        event.jobsTaken = event.jobsTaken.filter((kind) => kind !== request.job);
        Object.assign(request, { job: null, jobGiven: false });
        if (member) member.job = null;
      }
      notify("requests", "members", "events");
    },

    // -- still coming? -------------------------------------------------------------------
    subscribeMyKey(eventId, userId, cb) {
      return on("keys", () => {
        const key = byId(t.db().keys, rowId(eventId, userId));
        cb(key ? { ...key } : null);
      });
    },
    subscribeKeys(eventId, cb, onError) {
      const send = () => cb(t.db().keys.filter((k) => k.eventId === eventId).map((k) => ({ ...k })));
      const stop = listen(["keys"], hosting(eventId), send, onError);
      const answers =
        eventId === ANSWERING ? setInterval(() => demoGuestAnswers(eventId), ANSWER_EVERY_MS) : undefined;
      return () => {
        clearInterval(answers);
        stop();
      };
    },
    async confirmComing(eventId, userId, plusOnes) {
      await wait(300);
      const event = party(eventId);
      assertCanConfirm(event);
      const member = memberOf(eventId, userId);
      if (!member || plusOnes > member.plusOnes) throw NO_ACCESS();
      come(eventId, userId, plusOnes);
    },
    async askAgain(eventId, userId) {
      await wait(300);
      const event = party(eventId);
      mustHost(event);
      const { keys } = t.db();
      const id = rowId(eventId, userId);
      const key = byId(keys, id);
      if (key?.askedAgainAt || key?.answer) return;
      if (key) key.askedAgainAt = Date.now();
      else keys.push({ id, eventId, userId, answer: null, plusOnes: 0, answeredAt: null, askedAgainAt: Date.now() });
      t.pushNotification({
        userId,
        type: "stillComing",
        title: "Still coming?",
        body: `${first(event.host.displayName)} is counting heads for ${event.title}. One tap is enough.`,
        imageUrl: event.coverUrl,
        data: { eventId },
      });
      notify("keys");
      setTimeout(() => demoGuestAnswers(eventId, userId), ANSWER_EVERY_MS);
    },

    // -- which bell ------------------------------------------------------------------------
    async getEntryInfo(eventId) {
      await wait();
      const event = t.eventOf(eventId);
      const me = t.me();
      const allowed = event && (t.isHost(event, me) || (memberOf(eventId, me) && t.keyTurned(event, me)));
      const entry = allowed && byId(t.db().entries, eventId);
      return entry ? { bell: entry.bell, floor: entry.floor, hint: entry.hint, exit: entry.exit } : null;
    },
    async setEntryInfo(eventId, info) {
      await wait();
      mustHost(party(eventId));
      const db = t.db();
      db.entries = db.entries.filter((e) => e.id !== eventId);
      if (info) db.entries.push({ id: eventId, ...info });
      notify("events");
    },

    // -- the door ----------------------------------------------------------------------------
    subscribeDoor(eventId, cb, onError) {
      const send = () => {
        const door = byId(t.db().doors, eventId);
        cb({ people: [...(door?.people ?? [])], watching: { ...door?.watching } });
      };
      return listen(["door"], inside(eventId), send, onError);
    },
    async setDoorPeople(eventId, people) {
      await wait();
      mustHost(party(eventId));
      if (people.length > 3 || people.some((id) => !memberOf(eventId, id))) throw NO_ACCESS();
      const { doors } = t.db();
      const door = byId(doors, eventId);
      if (door) door.people = people;
      else doors.push({ id: eventId, people, watching: {} });
      notify("door");
    },
    async watchDoor(eventId, userId, watching) {
      await wait();
      if (!isOnDoor(eventId, userId)) throw NO_ACCESS();
      const { doors } = t.db();
      const door = byId(doors, eventId) ?? { id: eventId, people: [], watching: {} };
      if (!doors.includes(door)) doors.push(door);
      if (watching) door.watching[userId] = Date.now();
      else delete door.watching[userId];
      notify("door");
    },
    async ringDoor(eventId, userId, plusOnes) {
      await wait();
      const event = party(eventId);
      const { rings } = t.db();
      const id = rowId(eventId, userId);
      const last = byId(rings, id);
      assertCanRing(event, last ?? null);
      if (!memberOf(eventId, userId) || !t.keyTurned(event, userId)) throw NO_ACCESS();
      const ring = {
        id,
        eventId,
        userId,
        plusOnes,
        at: Date.now(),
        count: (last?.count ?? 0) + 1,
        status: "waiting" as const,
        takenBy: null,
      };
      if (last) Object.assign(last, ring);
      else rings.push(ring);
      notify("door");
      if (!t.isHost(event, t.me()) && eventId !== UNANSWERED) answerTheDoor(event, id);
    },
    subscribeMyRing(eventId, userId, cb) {
      return on("door", () => {
        const ring = byId(t.db().rings, rowId(eventId, userId));
        cb(ring ? { ...ring } : null);
      });
    },
    subscribeRings(eventId, cb, onError) {
      const send = () =>
        cb(
          t
            .db()
            .rings.filter((r) => r.eventId === eventId)
            .sort((a, b) => a.at - b.at)
            .map((r) => ({ ...r })),
        );
      return listen(["door"], () => isOnDoor(eventId, t.me()), send, onError);
    },
    async takeRing(eventId, guestId, userId) {
      await wait();
      if (!isOnDoor(eventId, userId)) throw NO_ACCESS();
      const ring = byId(t.db().rings, rowId(eventId, guestId));
      if (ring?.takenBy === userId) return;
      if (ring?.status !== "waiting") throw new AppError(copy.refused.someoneIsOnTheWay);
      Object.assign(ring, { status: "taken", takenBy: userId });
      notify("door");
    },
    async letIn(eventId, guestId) {
      await wait();
      const ring = byId(t.db().rings, rowId(eventId, guestId));
      if (!ring || ring.takenBy !== t.me()) throw NO_ACCESS();
      ring.status = "in";
      checkIn(party(eventId), guestId);
      notify("door");
    },
    async notThem(eventId, guestId, userId) {
      await wait();
      const event = party(eventId);
      const id = rowId(eventId, guestId);
      if (byId(t.db().rings, id)?.takenBy !== userId) throw NO_ACCESS();
      if (byId(t.db().doorAlerts, id)) return;
      t.db().doorAlerts.push({ id, eventId, userId: guestId, by: userId, at: Date.now() });
      const guest = t.getUser(guestId);
      t.tellHosts(
        event,
        "doorAlert",
        "Someone else was at the door",
        `${first(t.getUser(userId).displayName)} went down for ${first(guest.displayName)} and found someone else.`,
        guest,
      );
      notify("door");
    },
    subscribeDoorAlerts(eventId, cb, onError) {
      const send = () =>
        cb(
          t
            .db()
            .doorAlerts.filter((a) => a.eventId === eventId)
            .sort((a, b) => b.at - a.at)
            .map((a) => ({ ...a })),
        );
      return listen(["door"], hosting(eventId), send, onError);
    },

    // -- codes ---------------------------------------------------------------------------------
    async createInvite(eventId, label, maxUses) {
      await wait(300);
      const event = party(eventId);
      mustHost(event);
      if (isOver(event)) throw refuse("over");
      const { invites } = t.db();
      if (invites.filter((i) => i.eventId === eventId && i.kind === "host").length >= 50) throw refuse("too-many-invites");
      const code = newCode();
      const from = t.getUser(t.me()!);
      invites.push({
        id: code,
        code,
        eventId,
        kind: "host",
        fromId: from.id,
        fromName: first(from.displayName),
        guestId: null,
        label: label?.trim().slice(0, 24) || null,
        maxUses,
        usedBy: [],
        closed: false,
        createdAt: Date.now(),
      });
      notify("invites");
      return code;
    },
    subscribeInvites(eventId, cb, onError) {
      const send = () =>
        cb(
          t
            .db()
            .invites.filter((i) => i.eventId === eventId)
            .sort((a, b) => b.createdAt - a.createdAt)
            .map((i) => ({ ...i, usedBy: [...i.usedBy] })),
        );
      return listen(["invites"], hosting(eventId), send, onError);
    },
    async closeInvite(code) {
      await wait();
      const invite = byId(t.db().invites, code);
      if (!invite) throw refuse("unknown");
      if (invite.fromId !== t.me()) mustHost(party(invite.eventId));
      invite.closed = true;
      notify("invites");
    },
    async lookUpInvite(typed) {
      await wait(300);
      const { invite, event, isIn, ageProblem } = find(typed);
      const full = invite.kind === "host" && placesLeft(event) < 1;
      return {
        code: invite.code,
        eventId: event.id,
        title: event.title,
        startsAt: event.startsAt,
        timezone: event.timezone,
        area: event.location.approx.areaLabel,
        hostName: first(event.host.displayName),
        coverUrl: event.coverUrl,
        minAge: event.minAge,
        kind: invite.kind,
        fromName: invite.fromName,
        problem: isIn ? "already-in" : (ageProblem ?? (full ? "full" : null)),
      };
    },
    async takeKey(typed) {
      await wait(400);
      const { invite, event, me, isIn, ageProblem } = find(typed);
      if (isIn) throw refuse("already-in");
      if (ageProblem) throw refuse(ageProblem);
      const db = t.db();
      const user = t.getUser(me);
      const id = rowId(event.id, me);
      const request: EventRequest = {
        id,
        eventId: event.id,
        userId: me,
        user: { ...t.userSnap(user), age: user.age, attended: user.stats.attended },
        hostId: event.hostId,
        status: "approved",
        message: null,
        plusOnes: 0,
        answeredAt: Date.now(),
        createdAt: Date.now(),
        ...NOTHING_EXTRA,
        invitedBy: { userId: invite.fromId, displayName: invite.fromName },
      };
      const save = () => {
        const wasWaiting = byId(db.requests, id)?.status === "pending";
        const waits = request.status === "pending";
        event.counts.pending += Number(waits) - Number(wasWaiting);
        db.requests = [...db.requests.filter((r) => r.id !== id), request];
        notify("requests", "members", "events", "chats", "invites");
        return { eventId: event.id, status: waits ? ("pending" as const) : ("approved" as const) };
      };
      if (invite.kind === "plusOne") {
        const friend = byId(db.requests, rowId(event.id, invite.fromId));
        const theirs = friend?.guests.find((g) => g.id === invite.guestId);
        const member = memberOf(event.id, invite.fromId);
        if (friend?.status !== "approved" || theirs?.status !== "keySent" || !member || byId(db.requests, id)?.status === "rejected") throw refuse("closed");
        theirs.status = "keyUsed";
        friend.plusOnes -= 1;
        member.plusOnes -= 1;
      } else if (placesLeft(event) < 1) {
        Object.assign(request, { status: "pending", answeredAt: null });
        return save();
      }
      request.byKey = true;
      invite.usedBy = [...new Set([...invite.usedBy, me])];
      t.addGuest(event, me, { plusOnes: 0, places: invite.kind === "plusOne" ? 0 : 1 });
      t.tellHosts(
        event,
        "guestNews",
        `${first(user.displayName)} is on the list`,
        `They used the code ${invite.fromName} sent for ${event.title}.`,
        user,
      );
      return save();
    },
    async setPlusOne(eventId, guestId, status) {
      await wait(300);
      const db = t.db();
      const me = t.me()!;
      const event = party(eventId);
      const request = byId(db.requests, rowId(eventId, me));
      if (request?.status !== "approved") throw refuse("not-in");
      if (isOver(event)) throw refuse("over");
      const guest = request.guests.find((g) => g.id === guestId);
      if (!guest) throw refuse("no-guest");
      if (guest.status === status) return guest.code;
      if (guest.status === "keyUsed" || guest.status === "cant") throw refuse("used");
      const old = guest.code && byId(db.invites, guest.code);
      if (old) old.closed = true;
      Object.assign(guest, { status, code: status === "keySent" ? newCode() : null });
      if (guest.code) {
        db.invites.push({
          id: guest.code,
          code: guest.code,
          eventId,
          kind: "plusOne",
          fromId: me,
          fromName: first(request.user.displayName),
          guestId,
          label: guest.name,
          maxUses: 1,
          usedBy: [],
          closed: false,
          createdAt: Date.now(),
        });
      }
      if (status === "cant") {
        request.plusOnes -= 1;
        event.counts.approved -= 1;
        const member = memberOf(eventId, me);
        if (member) member.plusOnes -= 1;
      }
      notify("requests", "members", "events", "invites");
      return guest.code;
    },

    // -- the end of the night ------------------------------------------------------------------------
    subscribeLiveNow(eventId, cb, onError) {
      const send = () => {
        const here = t.db().members.filter((m) => m.eventId === eventId && m.checkedInAt);
        const newHere = here.filter(
          (m) => (t.db().users.find((u) => u.id === m.userId)?.stats.attended ?? 0) <= 1,
        ).length;
        cb({ checkedIn: here.length, newHere });
      };
      return listen(["members"], inside(eventId), send, onError);
    },
    subscribeEnding(eventId, cb, onError) {
      const send = () => {
        const ending = byId(t.db().endings, eventId);
        cb(ending ? { ...ending, tally: { ...ending.tally } } : null);
      };
      return listen(["ending"], inside(eventId), send, onError);
    },
    async startEnding(eventId, songs, line) {
      await wait(300);
      const event = party(eventId);
      mustHost(event);
      assertCanStartEnding(event);
      const { endings } = t.db();
      if (byId(endings, eventId)) return;
      endings.push({
        id: eventId,
        songsLeft: 3,
        options: songs.slice(0, 3).map((label, i) => ({ id: `s${i}`, label })),
        line,
        tally: {},
        winnerId: null,
        startedAt: Date.now(),
      });
      notify("ending");
    },
    async undoEnding(eventId) {
      await wait();
      mustHost(party(eventId));
      const db = t.db();
      const ending = byId(db.endings, eventId);
      if (ending && Date.now() > ending.startedAt + UNDO_MS) {
        throw new AppError(copy.refused.tooLateToTakeBack);
      }
      db.endings = db.endings.filter((e) => e.id !== eventId);
      notify("ending");
    },
    async nextSong(eventId, result) {
      await wait();
      mustHost(party(eventId));
      const ending = byId(t.db().endings, eventId);
      if (!ending || ending.songsLeft === 0) return;
      Object.assign(ending, { songsLeft: ending.songsLeft - 1, ...result });
      notify("ending");
    },
    async voteLastSong(eventId, userId, optionId) {
      const { endings, songVotes } = t.db();
      const ending = byId(endings, eventId);
      if (!ending || ending.songsLeft <= 1) throw new AppError(copy.refused.theVoteIsClosed);
      if (!t.isInside(party(eventId), userId)) throw NO_ACCESS();
      if (!ending.options.some((o) => o.id === optionId)) throw NO_ACCESS();
      const id = rowId(eventId, userId);
      const vote = byId(songVotes, id);
      if (vote) Object.assign(vote, { optionId, at: Date.now() });
      else songVotes.push({ id, eventId, userId, optionId, at: Date.now() });
      notify("ending");
    },
    subscribeMySongVote(eventId, userId, cb) {
      return on("ending", () => {
        const vote = byId(t.db().songVotes, rowId(eventId, userId));
        cb(vote ? { ...vote } : null);
      });
    },
    subscribeSongVotes(eventId, cb, onError) {
      const send = () => cb(t.db().songVotes.filter((v) => v.eventId === eventId).map((v) => ({ ...v })));
      const stop = listen(["ending"], hosting(eventId), send, onError);
      const votes = eventId === VOTING ? setInterval(() => demoGuestVotes(eventId), 1000) : undefined;
      return () => {
        clearInterval(votes);
        stop();
      };
    },
    // -- party games: the same refusals as the rules ------------------------------------------
    subscribeGame(eventId, cb, onError) {
      const send = () => {
        const game = byId(t.db().games, eventId);
        cb(game ? { ...game, players: [...game.players], tally: { ...game.tally } } : null);
      };
      const stop = listen(["games"], inside(eventId), send, onError);
      const others = setInterval(() => demoTable(eventId), 500);
      return () => {
        clearInterval(others);
        stop();
      };
    },
    async startGame(eventId, userId, kind, sips) {
      await wait();
      const event = party(eventId);
      assertCanPlay(event);
      if (!t.isInside(event, userId)) throw NO_ACCESS();
      const db = t.db();
      if (byId(db.games, eventId)) throw new AppError(copy.refused.aGameIsOn);
      db.gameAnswers = db.gameAnswers.filter((a) => a.eventId !== eventId);
      db.games.push({ id: eventId, ...newGame(userId, kind, sips), startedAt: Date.now(), roundAt: Date.now() });
      notify("games");
    },
    async sitDown(eventId, userId) {
      await wait();
      if (!t.isInside(party(eventId), userId)) throw NO_ACCESS();
      const game = byId(t.db().games, eventId) ?? null;
      assertCanSit(game, userId);
      if (!game.players.includes(userId)) game.players.push(userId);
      notify("games");
    },
    async leaveTable(eventId, userId) {
      await wait();
      const db = t.db();
      const game = byId(db.games, eventId);
      if (!game?.players.includes(userId)) return;
      const left = withoutPlayer(game, userId);
      if (left) Object.assign(game, left);
      else db.games = db.games.filter((g) => g.id !== eventId);
      notify("games");
    },
    async nextRound(eventId, round, turnId) {
      const game = dealt(eventId);
      if (round !== game.round + 1) return;
      deal(game, turnId);
      notify("games");
    },
    async showRound(eventId, tally) {
      Object.assign(dealt(eventId), { phase: "show", tally });
      notify("games");
    },
    async chooseTruth(eventId, choice) {
      const game = byId(t.db().games, eventId);
      if (!game || game.turnId !== t.me() || game.choice) throw NO_ACCESS();
      Object.assign(game, { choice });
      notify("games");
    },
    async answerRound(eventId, userId, round, choice) {
      const game = byId(t.db().games, eventId);
      if (!game) throw new AppError(copy.refused.theGameIsOver);
      if (!game.players.includes(userId)) throw NO_ACCESS();
      if (game.phase !== "ask" || round !== game.round) throw new AppError(copy.refused.theRoundIsOver);
      giveAnswer(game, userId, choice);
      notify("games");
    },
    subscribeMyAnswer(eventId, userId, cb) {
      return on("games", () => {
        const answer = byId(t.db().gameAnswers, rowId(eventId, userId));
        cb(answer ? { ...answer } : null);
      });
    },
    subscribeAnswers(eventId, cb, onError) {
      const deals = () => byId(t.db().games, eventId)?.dealerId === t.me();
      const send = () => cb(t.db().gameAnswers.filter((a) => a.eventId === eventId).map((a) => ({ ...a })));
      return listen(["games"], deals, send, onError);
    },
    async endGame(eventId) {
      await wait();
      const db = t.db();
      const game = byId(db.games, eventId);
      const mine = game?.dealerId === t.me() || t.isHost(party(eventId), t.me());
      if (game && !mine && !isQuiet(game, Date.now())) throw NO_ACCESS();
      db.games = db.games.filter((g) => g.id !== eventId);
      notify("games");
    },
    async closeNight(eventId) {
      await wait(300);
      const event = party(eventId);
      mustHost(event);
      if (isOver(event)) throw refuse("over");
      const now = Date.now();
      if (event.startsAt >= now) throw NO_ACCESS();
      Object.assign(event, { endsAt: now, status: "ended", updatedAt: now });
      event.counts.checkedIn = cameTo(t.db(), eventId);
      const host = t.getUser(event.hostId);
      host.stats.welcomed = (host.stats.welcomed ?? 0) + event.counts.checkedIn;
      t.db().liftNotes.forEach((n) => {
        if (n.eventId === eventId) n.endsAt = now;
      });
      notify("events", "users", "neighbours");
    },

    // -- thank-yous ----------------------------------------------------------------------------------------
    async getFarewell(eventId, userId) {
      await wait();
      const mine = byId(t.db().farewells, rowId(eventId, userId));
      return mine ? { note: mine.note, deliverAt: mine.deliverAt } : null;
    },
    async leaveFarewell(eventId, userId, note) {
      await wait(300);
      const event = party(eventId);
      assertCanThank(event);
      if (!memberOf(eventId, userId)) throw NO_ACCESS();
      const { farewells } = t.db();
      const id = rowId(eventId, userId);
      const mine = byId(farewells, id);
      if (mine) mine.note = note;
      else farewells.push({ id, eventId, userId, note, deliverAt: morningAfter(event.endsAt, event.timezone) });
      notify("notes");
    },
    async takeBackFarewell(eventId, userId) {
      await wait();
      const db = t.db();
      db.farewells = db.farewells.filter((f) => f.id !== rowId(eventId, userId));
      notify("notes");
    },
    subscribeFarewellNotes(eventId, cb, onError) {
      const send = () => {
        deliver(party(eventId));
        cb(t.db().farewellNotes.filter((n) => n.eventId === eventId).map((n) => ({ ...n })));
      };
      return listen(["notes"], hosting(eventId), send, onError);
    },
    async markNoteAnswered(eventId, userId) {
      const note = byId(t.db().farewellNotes, rowId(eventId, userId));
      if (note) note.answeredAt ??= Date.now();
      notify("notes");
    },
    async deleteFarewellNote(eventId, userId) {
      await wait();
      mustHost(party(eventId));
      const db = t.db();
      db.farewellNotes = db.farewellNotes.filter((n) => n.id !== rowId(eventId, userId));
      notify("notes");
    },

    // -- the neighbours --------------------------------------------------------------------------------------
    subscribeLiftNote(eventId, cb, onError) {
      const send = () => {
        const notes = t.db().liftNotes.filter((n) => n.eventId === eventId);
        const note = notes[notes.length - 1];
        cb(note ? { ...note } : null);
      };
      return listen(["neighbours"], hosting(eventId), send, onError);
    },
    async createLiftNote(eventId) {
      await wait(300);
      const event = party(eventId);
      mustHost(event);
      const { liftNotes } = t.db();
      liftNotes.forEach((n) => {
        if (n.eventId === eventId) n.closed = true;
      });
      const token = t.uid();
      const { startsAt, endsAt } = event;
      liftNotes.push({ id: token, token, eventId, startsAt, endsAt, answer: null, seenAt: null, mutedUntil: null, closed: false });
      notify("neighbours");
      return token;
    },
    subscribeNeighbourSignals(token, cb, onError) {
      const send = () =>
        cb(
          t
            .db()
            .signals.filter((s) => s.token === token)
            .sort((a, b) => b.at - a.at)
            .map((s) => ({ ...s })),
        );
      return listen(["neighbours"], () => hosting(noteOf(token).eventId)(), send, onError);
    },
    async answerNeighbours(token, answer) {
      await wait();
      mustHost(party(noteOf(token).eventId));
      Object.assign(noteOf(token), { answer, seenAt: Date.now() });
      notify("neighbours");
    },
    async muteNeighbours(token, until) {
      await wait();
      mustHost(party(noteOf(token).eventId));
      noteOf(token).mutedUntil = until;
      notify("neighbours");
    },
    async closeLiftNote(token) {
      await wait();
      mustHost(party(noteOf(token).eventId));
      noteOf(token).closed = true;
      notify("neighbours");
    },
    subscribeNeighbourNote(token, cb) {
      return on("neighbours", () => {
        const note = byId(t.db().liftNotes, token);
        cb(note ? { ...note } : null);
      });
    },
    async sendNeighbourSignal(token, kind) {
      await wait();
      const note = noteOf(token);
      const now = Date.now();
      const listening =
        !note.closed && (note.mutedUntil ?? 0) <= now && note.startsAt <= now && note.endsAt > now;
      const { signals } = t.db();
      const id = `${token}_${signalSlot(now)}`;
      const last = byId(signals, id);
      if (!listening || (last && (last.kind === "far" || kind === "bit"))) throw NO_ACCESS();
      if (last) Object.assign(last, { kind, at: now });
      else signals.push({ id, token, kind, at: now });
      notify("neighbours");
    },
  };

  /** Demo magic: whoever is dancing and hasn't voted picks a song. */
  function demoGuestVotes(eventId: string) {
    const { endings, songVotes, members } = t.db();
    const ending = byId(endings, eventId);
    if (!ending || ending.songsLeft <= 1 || ending.options.length === 0) return;
    const voted = songVotes.filter((v) => v.eventId === eventId && v.at >= ending.startedAt).map((v) => v.userId);
    const next = members.find((m) => m.eventId === eventId && m.checkedInAt && m.role === "guest" && !voted.includes(m.userId));
    if (!next) return;
    const id = rowId(eventId, next.userId);
    const { id: optionId } = ending.options[(voted.length * 2) % ending.options.length]!;
    t.db().songVotes = [...songVotes.filter((v) => v.id !== id), { id, eventId, userId: next.userId, optionId, at: Date.now() }];
    tell("ending");
  }

  /** The game I deal. */
  function dealt(eventId: string) {
    const game = byId(t.db().games, eventId);
    if (!game) throw new AppError(copy.refused.theGameIsOver);
    if (game.dealerId !== t.me()) throw NO_ACCESS();
    return game;
  }
  function deal(game: Game, turnId: string | null) {
    Object.assign(game, { round: game.round + 1, turnId, phase: "ask", choice: null, tally: {}, roundAt: Date.now() });
  }
  function giveAnswer(game: Game & { id: string }, userId: string, choice: string) {
    const db = t.db();
    const answer = { id: rowId(game.id, userId), eventId: game.id, userId, round: game.round, choice, at: Date.now() };
    db.gameAnswers = [...db.gameAnswers.filter((a) => a.id !== answer.id), answer];
  }

  /**
   * Demo magic: the others at the table. They sit down, answer and choose, one
   * thing a second, and go on by themselves when one of them deals.
   */
  function demoTable(eventId: string) {
    const now = Date.now();
    const game = byId(t.db().games, eventId);
    // Two screens may be looking.
    if (!game || eventId === QUIET_TABLE || Math.abs(now - lastMove) < 950) return;
    lastMove = now;
    const me = t.me();
    // The demo city is hours old when somebody opens this. Only one table in it has gone quiet.
    if (isQuiet(game, now)) {
      game.roundAt = now;
      return tell("games");
    }
    const since = now - game.roundAt;
    const iDeal = game.dealerId === me;
    const here = t.db().members.filter((m) => m.eventId === eventId && m.checkedInAt).map((m) => m.userId);
    const bots = game.players.filter((id) => id !== me);

    if (game.round === 0) {
      const next = here.find((id) => id !== me && !game.players.includes(id));
      if (next && game.players.length < 6) game.players.push(next);
      else if (!iDeal && game.players.includes(me ?? "")) deal(game, nextTurn(game, game.players));
      else return;
      return tell("games");
    }
    if (game.phase === "ask" && isAsked(game.kind)) {
      const given = t.db().gameAnswers.filter((a) => a.eventId === eventId && a.round === game.round);
      const waiting = bots.filter((id) => !given.some((a) => a.userId === id));
      const i = given.length + game.round;
      if (waiting.length) {
        const choice = game.kind === "likely" ? game.players[(i * 3) % Math.min(3, game.players.length)]! : i % 3 ? "a" : "b";
        giveAnswer(game, waiting[0]!, choice);
        return tell("games");
      }
      const mine = !game.players.includes(me ?? "") || given.some((a) => a.userId === me);
      if (iDeal || (!mine && since < 25_000)) return;
      Object.assign(game, { phase: "show", tally: gameTally(game, given) });
      // How long the answer stays up.
      game.roundAt = now;
      return tell("games");
    }
    if (game.kind === "truth" && !game.choice) {
      if (game.turnId === me || since < 4000) return;
      Object.assign(game, { choice: game.round % 2 ? "truth" : "dare", roundAt: iDeal ? game.roundAt : now });
      return tell("games");
    }
    if (iDeal) return;
    if (game.kind === "phone" && game.phase === "ask") {
      if (since < 12_000) return;
      Object.assign(game, { phase: "show", roundAt: now });
      return tell("games");
    }
    if (since > 9000) {
      deal(game, nextTurn(game, game.players));
      tell("games");
    }
  }

  /** Demo magic: at somebody else's party, the host comes down and opens. */
  function answerTheDoor(event: TipsyEvent, ringId: string) {
    const ringNow = () => byId(t.db().rings, ringId);
    setTimeout(() => {
      const ring = ringNow();
      if (ring?.status !== "waiting") return;
      Object.assign(ring, { status: "taken", takenBy: event.hostId });
      notify("door");
    }, 4000);
    setTimeout(() => {
      const ring = ringNow();
      if (ring?.status !== "taken" || ring.takenBy !== event.hostId) return;
      ring.status = "in";
      if (deriveEventState(event) === "live") checkIn(event, ring.userId);
      notify("door");
    }, 12_000);
  }
}
