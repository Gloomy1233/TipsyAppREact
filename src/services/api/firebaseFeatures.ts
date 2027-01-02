/** The live backend of the key, the door, codes, jobs, the end of the night and the neighbours. */
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  increment,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { copy } from "@/copy";
import type { InvitePreview, TipsyEvent } from "@/types/models";
import { morningAfter, signalSlot } from "@/utils/night";
import { AppError } from "../errors";
import { getDb, getFbFunctions } from "../firebase/app";
import {
  doorAlertModel,
  doorModel,
  endingModel,
  entryModel,
  eventModel,
  farewellModel,
  farewellNoteModel,
  gameAnswerModel,
  gameModel,
  inviteModel,
  keyModel,
  liveNowModel,
  neighbourNoteModel,
  neighbourSignalModel,
  neighbourTokenModel,
  pushModel,
  readDoc,
  ringModel,
  songVoteModel,
} from "../firebase/converters";
import { secureRandom } from "../random";
import {
  assertCanConfirm,
  assertCanPlay,
  assertCanRing,
  assertCanSit,
  assertCanStartEnding,
  assertCanThank,
  cleanCode,
  newGame,
  withoutPlayer,
} from "./checks";
import type { FeatureApi } from "./featureTypes";
import { firebaseMeet } from "./firebaseMeet";
import { firebaseReviews } from "./firebaseReviews";
import { privateDoc, readPrivate, watchDoc, watchList } from "./firebaseRead";
import type { Unsubscribe } from "./types";

const PHONES = 10;

const eventDoc = (eventId: string) => doc(getDb(), "events", eventId);
const inEvent = (eventId: string, ...path: [string, ...string[]]) => doc(getDb(), "events", eventId, ...path);
const gameDoc = (eventId: string) => inEvent(eventId, "live", "game");
const listIn = (eventId: string, name: string) => collection(getDb(), "events", eventId, name);
const requestDoc = (eventId: string, userId: string) => doc(getDb(), "eventRequests", `${eventId}_${userId}`);
const farewellDoc = (eventId: string, userId: string) => doc(getDb(), "farewells", `${eventId}_${userId}`);
const noteDoc = (token: string) => doc(getDb(), "neighbourNotes", token);
const pushDoc = (userId: string) => doc(getDb(), "users", userId, "private", "push");

const call = async <T>(name: string, data: object): Promise<T> =>
  (await httpsCallable<object, T>(getFbFunctions(), name)(data)).data;

/** Asked before a write the rules would refuse, so that the refusal has words. */
async function party(eventId: string): Promise<TipsyEvent> {
  const event = readDoc(eventModel, await getDoc(eventDoc(eventId)));
  if (!event) throw new AppError(copy.refused.thisPartyIsntAvailable);
  return event;
}

/** Twenty letters and digits, from the phone's own randomness: nobody can guess a page. */
const newToken = () => {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length: 20 }, () => letters[Math.floor(secureRandom() * letters.length)]).join("");
};

export const firebaseFeatures: FeatureApi = {
  ...firebaseMeet,
  ...firebaseReviews,

  // -- pings -------------------------------------------------------------------
  async getPingSettings(userId) {
    const snap = await getDoc(pushDoc(userId));
    const { parties = true, requests = true, messages = true } = readDoc(pushModel, snap) ?? {};
    return { parties, requests, messages };
  },

  async setPingSettings(userId, patch) {
    await runTransaction(getDb(), async (tx) => {
      const now = await tx.get(pushDoc(userId));
      if (now.exists()) tx.update(pushDoc(userId), patch);
      else tx.set(pushDoc(userId), { tokens: [], ...patch });
    });
  },

  async addPushToken(userId, token) {
    await runTransaction(getDb(), async (tx) => {
      const now = readDoc(pushModel, await tx.get(pushDoc(userId)));
      if (now?.tokens.includes(token)) return;
      const tokens = [...(now?.tokens ?? []), token].slice(-PHONES);
      tx.set(pushDoc(userId), { tokens }, { merge: true });
    });
  },

  async removePushToken(userId, token) {
    const now = await getDoc(pushDoc(userId));
    if (now.exists()) await updateDoc(pushDoc(userId), { tokens: arrayRemove(token) });
  },

  // -- requests ------------------------------------------------------------------
  async markRequestSeen(requestId) {
    await updateDoc(doc(getDb(), "eventRequests", requestId), { seenAt: serverTimestamp() });
  },

  async leaveParty(eventId) {
    await call("leaveParty", { eventId });
  },

  async offerJob(eventId, userId, job) {
    // Giving it back also frees it for others: `onRequestWritten`.
    await updateDoc(requestDoc(eventId, userId), { job });
  },

  async giveJob(requestId, give) {
    await call("giveJob", { requestId, give });
  },

  // -- still coming? ---------------------------------------------------------------
  subscribeMyKey(eventId, userId, cb, onError) {
    return watchDoc(inEvent(eventId, "keys", userId), keyModel, cb, onError);
  },

  subscribeKeys(eventId, cb, onError) {
    return watchList("keys", listIn(eventId, "keys"), keyModel, cb, onError);
  },

  async confirmComing(eventId, userId, plusOnes) {
    assertCanConfirm(await party(eventId));
    try {
      // merge: the host's question stays on it.
      await setDoc(
        inEvent(eventId, "keys", userId),
        { answer: "coming", plusOnes, answeredAt: serverTimestamp() },
        { merge: true },
      );
    } catch (e) {
      // This phone's clock runs ahead, or behind. The server's counts.
      if ((e as { code?: string }).code === "permission-denied") {
        throw new AppError(copy.refused.notTheHourYet, "forbidden");
      }
      throw e;
    }
  },

  async askAgain(eventId, userId) {
    const ref = inEvent(eventId, "keys", userId);
    await runTransaction(getDb(), async (tx) => {
      const key = readDoc(keyModel, await tx.get(ref));
      if (key?.askedAgainAt || key?.answer) return;
      const askedAgainAt = serverTimestamp();
      if (key) tx.update(ref, { askedAgainAt });
      else tx.set(ref, { answer: null, plusOnes: 0, answeredAt: null, askedAgainAt });
    });
  },

  // -- which bell --------------------------------------------------------------------
  getEntryInfo(eventId) {
    return readPrivate(eventId, "entry", entryModel);
  },

  async setEntryInfo(eventId, info) {
    if (info) await setDoc(privateDoc(eventId, "entry"), info);
    else await deleteDoc(privateDoc(eventId, "entry"));
  },

  // -- the door ------------------------------------------------------------------------
  subscribeDoor(eventId, cb, onError) {
    return watchDoc(
      privateDoc(eventId, "door"),
      doorModel,
      (door) => cb(door ?? { people: [], watching: {} }),
      onError,
    );
  },

  async setDoorPeople(eventId, people) {
    await setDoc(privateDoc(eventId, "door"), { people }, { merge: true });
  },

  async watchDoor(eventId, userId, watching) {
    const ref = privateDoc(eventId, "door");
    await runTransaction(getDb(), async (tx) => {
      const door = await tx.get(ref);
      if (door.exists()) {
        tx.update(ref, { [`watching.${userId}`]: watching ? serverTimestamp() : deleteField() });
      } else if (watching) {
        tx.set(ref, { people: [], watching: { [userId]: serverTimestamp() } });
      }
    });
  },

  async ringDoor(eventId, userId, plusOnes) {
    const ref = inEvent(eventId, "rings", userId);
    const [event, snap] = await Promise.all([party(eventId), getDoc(ref)]);
    const last = readDoc(ringModel, snap);
    assertCanRing(event, last);
    await setDoc(ref, {
      plusOnes,
      // Gone from the app. The rules still ask for the field, for phones with an older Tipsy.
      knock: null,
      at: serverTimestamp(),
      count: (last?.count ?? 0) + 1,
      status: "waiting",
      takenBy: null,
    });
  },

  subscribeMyRing(eventId, userId, cb, onError) {
    return watchDoc(inEvent(eventId, "rings", userId), ringModel, cb, onError);
  },

  subscribeRings(eventId, cb, onError) {
    return watchList("rings", query(listIn(eventId, "rings"), orderBy("at", "asc")), ringModel, cb, onError);
  },

  async takeRing(eventId, guestId, userId) {
    const ref = inEvent(eventId, "rings", guestId);
    await runTransaction(getDb(), async (tx) => {
      const ring = readDoc(ringModel, await tx.get(ref));
      if (ring?.takenBy === userId) return;
      if (ring?.status !== "waiting") throw new AppError(copy.refused.someoneIsOnTheWay);
      tx.update(ref, { status: "taken", takenBy: userId });
    });
  },

  async letIn(eventId, guestId) {
    await updateDoc(inEvent(eventId, "rings", guestId), { status: "in" });
  },

  async notThem(eventId, guestId, userId) {
    await setDoc(inEvent(eventId, "doorAlerts", guestId), { by: userId, at: serverTimestamp() });
  },

  subscribeDoorAlerts(eventId, cb, onError) {
    return watchList(
      "doorAlerts",
      query(listIn(eventId, "doorAlerts"), orderBy("at", "desc")),
      doorAlertModel,
      cb,
      onError,
    );
  },

  // -- codes -----------------------------------------------------------------------------
  async createInvite(eventId, label, maxUses) {
    return (await call<{ code: string }>("createInvite", { eventId, label, maxUses })).code;
  },

  subscribeInvites(eventId, cb, onError) {
    return watchList(
      "invites",
      query(collection(getDb(), "invites"), where("eventId", "==", eventId)),
      inviteModel,
      (rows) => cb(rows.sort((a, b) => b.createdAt - a.createdAt)),
      onError,
    );
  },

  async closeInvite(code) {
    await updateDoc(doc(getDb(), "invites", code), { closed: true });
  },

  lookUpInvite(code) {
    return call<InvitePreview>("lookUpInvite", { code: cleanCode(code) });
  },

  takeKey(code) {
    return call("takeKey", { code: cleanCode(code) });
  },

  async setPlusOne(eventId, guestId, status) {
    return (await call<{ code: string | null }>("setPlusOne", { eventId, guestId, status })).code;
  },

  // -- the end of the night ------------------------------------------------------------------
  subscribeLiveNow(eventId, cb, onError) {
    return watchDoc(
      inEvent(eventId, "live", "now"),
      liveNowModel,
      (now) => cb(now ?? { checkedIn: 0, newHere: 0 }),
      onError,
    );
  },

  subscribeEnding(eventId, cb, onError) {
    return watchDoc(inEvent(eventId, "live", "ending"), endingModel, cb, onError);
  },

  async startEnding(eventId, songs, line) {
    assertCanStartEnding(await party(eventId));
    await setDoc(inEvent(eventId, "live", "ending"), {
      songsLeft: 3,
      options: songs.map((label, i) => ({ id: `s${i}`, label })),
      line,
      tally: {},
      winnerId: null,
      startedAt: serverTimestamp(),
    });
  },

  async undoEnding(eventId) {
    await deleteDoc(inEvent(eventId, "live", "ending"));
  },

  async nextSong(eventId, result) {
    await updateDoc(inEvent(eventId, "live", "ending"), { songsLeft: increment(-1), ...result });
  },

  async voteLastSong(eventId, userId, optionId) {
    await setDoc(inEvent(eventId, "live", "ending", "votes", userId), { optionId, at: serverTimestamp() });
  },

  subscribeMySongVote(eventId, userId, cb, onError) {
    return watchDoc(inEvent(eventId, "live", "ending", "votes", userId), songVoteModel, cb, onError);
  },

  subscribeSongVotes(eventId, cb, onError) {
    return watchList(
      "songVotes",
      collection(getDb(), "events", eventId, "live", "ending", "votes"),
      songVoteModel,
      cb,
      onError,
    );
  },

  async closeNight(eventId) {
    await updateDoc(eventDoc(eventId), { endsAt: serverTimestamp(), updatedAt: serverTimestamp() });
  },

  // -- party games ---------------------------------------------------------------------------------
  subscribeGame(eventId, cb, onError) {
    return watchDoc(gameDoc(eventId), gameModel, cb, onError);
  },

  async startGame(eventId, userId, kind, sips) {
    assertCanPlay(await party(eventId));
    if ((await getDoc(gameDoc(eventId))).exists()) throw new AppError(copy.refused.aGameIsOn);
    await setDoc(gameDoc(eventId), {
      ...newGame(userId, kind, sips),
      startedAt: serverTimestamp(),
      roundAt: serverTimestamp(),
    });
  },

  async sitDown(eventId, userId) {
    const game = readDoc(gameModel, await getDoc(gameDoc(eventId)));
    assertCanSit(game, userId);
    await updateDoc(gameDoc(eventId), { players: arrayUnion(userId) });
  },

  async leaveTable(eventId, userId) {
    await runTransaction(getDb(), async (tx) => {
      const game = readDoc(gameModel, await tx.get(gameDoc(eventId)));
      if (!game?.players.includes(userId)) return;
      const left = withoutPlayer(game, userId);
      if (left) tx.update(gameDoc(eventId), left);
      else tx.delete(gameDoc(eventId));
    });
  },

  async nextRound(eventId, round, turnId) {
    await updateDoc(gameDoc(eventId), {
      round,
      turnId,
      phase: "ask",
      choice: null,
      tally: {},
      roundAt: serverTimestamp(),
    });
  },

  async showRound(eventId, tally) {
    await updateDoc(gameDoc(eventId), { phase: "show", tally });
  },

  async chooseTruth(eventId, choice) {
    await updateDoc(gameDoc(eventId), { choice });
  },

  async answerRound(eventId, userId, round, choice) {
    await setDoc(inEvent(eventId, "live", "game", "answers", userId), { round, choice, at: serverTimestamp() });
  },

  subscribeMyAnswer(eventId, userId, cb, onError) {
    return watchDoc(inEvent(eventId, "live", "game", "answers", userId), gameAnswerModel, cb, onError);
  },

  subscribeAnswers(eventId, cb, onError) {
    return watchList(
      "gameAnswers",
      collection(getDb(), "events", eventId, "live", "game", "answers"),
      gameAnswerModel,
      cb,
      onError,
    );
  },

  async endGame(eventId) {
    await deleteDoc(gameDoc(eventId));
  },

  // -- thank-yous ----------------------------------------------------------------------------------
  async getFarewell(eventId, userId) {
    return readDoc(farewellModel, await getDoc(farewellDoc(eventId, userId)));
  },

  async leaveFarewell(eventId, userId, note) {
    const event = await party(eventId);
    assertCanThank(event);
    const ref = farewellDoc(eventId, userId);
    await runTransaction(getDb(), async (tx) => {
      if ((await tx.get(ref)).exists()) {
        tx.update(ref, { note });
        return;
      }
      const deliverAt = Timestamp.fromMillis(morningAfter(event.endsAt, event.timezone));
      tx.set(ref, { eventId, userId, note, deliverAt });
    });
  },

  async takeBackFarewell(eventId, userId) {
    await deleteDoc(farewellDoc(eventId, userId));
  },

  subscribeFarewellNotes(eventId, cb, onError) {
    return watchList("notes", listIn(eventId, "notes"), farewellNoteModel, cb, onError);
  },

  async markNoteAnswered(eventId, userId) {
    await updateDoc(inEvent(eventId, "notes", userId), { answeredAt: serverTimestamp() });
  },

  async deleteFarewellNote(eventId, userId) {
    await deleteDoc(inEvent(eventId, "notes", userId));
  },

  // -- the neighbours --------------------------------------------------------------------------------
  subscribeLiftNote(eventId, cb, onError) {
    let stopNote: Unsubscribe | undefined;
    const stopToken = watchDoc(
      privateDoc(eventId, "neighbour"),
      neighbourTokenModel,
      (now) => {
        stopNote?.();
        stopNote = undefined;
        if (!now) cb(null);
        else stopNote = watchDoc(noteDoc(now.token), neighbourNoteModel, cb, onError);
      },
      onError,
    );
    return () => {
      stopNote?.();
      stopToken();
    };
  },

  async createLiftNote(eventId) {
    const [event, old] = await Promise.all([
      party(eventId),
      readPrivate(eventId, "neighbour", neighbourTokenModel),
    ]);
    const token = newToken();
    const batch = writeBatch(getDb());
    batch.set(noteDoc(token), {
      startsAt: Timestamp.fromMillis(event.startsAt),
      endsAt: Timestamp.fromMillis(event.endsAt),
      answer: null,
      seenAt: null,
      mutedUntil: null,
      closed: false,
    });
    batch.set(doc(getDb(), "neighbourNotes", token, "private", "owner"), { eventId });
    batch.set(privateDoc(eventId, "neighbour"), { token });
    if (old) batch.update(noteDoc(old.token), { closed: true });
    await batch.commit();
    return token;
  },

  subscribeNeighbourSignals(token, cb, onError) {
    return watchList(
      "neighbourSignals",
      query(collection(getDb(), "neighbourNotes", token, "signals"), orderBy("at", "desc")),
      neighbourSignalModel,
      cb,
      onError,
    );
  },

  async answerNeighbours(token, answer) {
    await updateDoc(noteDoc(token), { answer, seenAt: serverTimestamp() });
  },

  async muteNeighbours(token, until) {
    await updateDoc(noteDoc(token), { mutedUntil: until === null ? null : Timestamp.fromMillis(until) });
  },

  async closeLiftNote(token) {
    await updateDoc(noteDoc(token), { closed: true });
  },

  subscribeNeighbourNote(token, cb, onError) {
    return watchDoc(noteDoc(token), neighbourNoteModel, cb, onError);
  },

  async sendNeighbourSignal(token, kind) {
    await setDoc(doc(getDb(), "neighbourNotes", token, "signals", signalSlot()), {
      kind,
      at: serverTimestamp(),
    });
  },
};
