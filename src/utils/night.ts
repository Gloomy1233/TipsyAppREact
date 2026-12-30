/** Times around a party that the phone and the server have to agree on. */
import type { Ending, EventRequest, GuestKey, JobKind, SongVote, TipsyEvent } from "@/types/models";
import { dayAndTime, offsetOf } from "./datetime";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const JOB_KINDS: readonly JobKind[] = ["door", "music", "introducer"];
export const JOB_MINUTES = 45;

/** What a host gets who wants a key hour: five hours before, until two hours after. */
export const USUAL_KEY_HOUR = { opensBefore: 300, locksAfter: 120 } as const;

/** Guests keep the address until two days after the end. */
export const ADDRESS_CLOSES = 48 * HOUR;

type Times = Pick<TipsyEvent, "startsAt" | "endsAt" | "keyHour">;

/** When the address opens for guests who say they're coming. Null: right after approval. */
export const keyOpensAt = (e: Times): number | null =>
  e.keyHour ? e.startsAt - e.keyHour.opensBefore * MINUTE : null;

/** "Saturday at 17:00", or null once it is open, and for a party without a key hour. */
export const opensWhen = (e: Times & Pick<TipsyEvent, "timezone">, now = Date.now()): string | null => {
  const at = keyOpensAt(e);
  return at !== null && at > now ? dayAndTime(at, e.timezone) : null;
};

export const keyLocksAt = (e: Times): number =>
  e.keyHour ? e.endsAt + e.keyHour.locksAfter * MINUTE : e.endsAt + ADDRESS_CLOSES;

/** Whether guests can say they're coming, and see the address once they have. */
export const inKeyHour = (e: Times, now = Date.now()): boolean =>
  e.keyHour !== null && now >= keyOpensAt(e)! && now < keyLocksAt(e);

/**
 * The party with its address taken off the phone. The phone's clock may only
 * take away: what opens is up to the server.
 */
export const withoutAddress = (e: TipsyEvent): TipsyEvent => ({
  ...e,
  location: { ...e.location, exact: null, address: null, postalCode: null },
});

export type Answer = "coming" | "silent" | "cant" | "takenBack";
export interface Head {
  request: EventRequest;
  key: GuestKey | null;
  answer: Answer;
}

/** Who said what to "Still coming?", for the host. Silence is only that. */
export function countHeads(requests: EventRequest[], keys: GuestKey[]) {
  const answers = new Map(keys.map((k) => [k.userId, k]));
  const heads = requests.flatMap((request): Head[] => {
    const key = answers.get(request.userId) ?? null;
    if (request.status === "approved") {
      return [{ request, key, answer: key?.answer === "coming" ? "coming" : "silent" }];
    }
    if (request.status !== "cancelled") return [];
    if (request.takenBack) return [{ request, key, answer: "takenBack" }];
    return request.left ? [{ request, key, answer: "cant" }] : [];
  });
  const of = (answer: Answer) => heads.filter((h) => h.answer === answer);
  const coming = of("coming");
  const silent = of("silent");
  /** Friends come on top. Someone who said yes may bring fewer than were let in. */
  const friends = {
    coming: coming.reduce((n, h) => n + (h.key?.plusOnes ?? 0), 0),
    silent: silent.reduce((n, h) => n + h.request.plusOnes, 0),
  };
  return { coming, silent, cant: of("cant"), takenBack: of("takenBack"), friends };
}

/** The next moment at which a guest's address opens or closes. */
export const nextTurnOfKey = (e: Times, now = Date.now()): number | null =>
  [keyOpensAt(e), keyLocksAt(e)].find((at): at is number => at !== null && at > now) ?? null;

/** From when until when, or null if the party has no such job. */
export function jobTimes(e: Pick<TipsyEvent, "startsAt" | "jobs">, kind: JobKind) {
  const after = e.jobs[kind];
  if (after === undefined) return null;
  const startsAt = e.startsAt + after * MINUTE;
  return { kind, startsAt, endsAt: startsAt + JOB_MINUTES * MINUTE };
}

/** Jobs a guest can still offer to do. */
export const freeJobs = (e: Pick<TipsyEvent, "jobs" | "jobsTaken">): JobKind[] =>
  JOB_KINDS.filter((kind) => e.jobs[kind] !== undefined && !e.jobsTaken.includes(kind));

/**
 * The first 11:00, on the party's clock, at least 2 hours after the end. The same
 * for everyone, so it doesn't tell who left when. Same as in firebase/functions/src/night.ts.
 */
export function morningAfter(endsAt: number, zone: string): number {
  const earliest = endsAt + 2 * HOUR;
  const there = new Date(earliest + offsetOf(earliest, zone) * MINUTE);
  for (let days = 0; ; days++) {
    const eleven = Date.UTC(there.getUTCFullYear(), there.getUTCMonth(), there.getUTCDate() + days, 11);
    const at = eleven - offsetOf(eleven, zone) * MINUTE;
    if (at >= earliest) return at;
  }
}

/** Votes for the last song. Those from before "Not yet" belong to an ending that was taken back. */
export const tallyOf = (ending: Pick<Ending, "startedAt">, votes: SongVote[]): Record<string, number> => {
  const tally: Record<string, number> = {};
  for (const { optionId, at } of votes) {
    if (at >= ending.startedAt) tally[optionId] = (tally[optionId] ?? 0) + 1;
  }
  return tally;
};

/** The song most people want. Nobody voted, or as many for two: the one the host wrote first. */
export const winnerOf = (options: Ending["options"], tally: Record<string, number>): string | null =>
  options.reduce<string | null>((best, { id }) => (best === null || (tally[id] ?? 0) > (tally[best] ?? 0) ? id : best), null);

/** Neighbours can send one signal in each ten minutes. The number of these ten. */
export const signalSlot = (now = Date.now()): string => String(Math.floor(now / 600_000));
