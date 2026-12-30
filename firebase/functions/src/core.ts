/** What the other files share: telling people, refusing, and reading a party. */
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type Firestore,
  type Query,
} from "firebase-admin/firestore";

export const HOUR = 3_600_000;
export const MINUTE = 60_000;

export const millis = (value: unknown): number => (value instanceof Timestamp ? value.toMillis() : 0);
export const firstName = (name: unknown): string => String(name ?? "").split(" ")[0];
export const rowsOf = async (query: Query) => (await query.get()).docs.map((d) => d.data());

// -- telling people --------------------------------------------------------------

/** The three switches in Settings that a ping belongs to. */
export type PingKind = "parties" | "requests" | "messages";

/**
 * What a phone shows, also while it is locked: never an address, a surname or
 * anything a person wrote.
 */
export interface Ping {
  userId: string;
  kind: PingKind;
  title: string;
  body: string;
  /** Which notice it belongs to, so that switching that news off silences it too. */
  type?: string;
  data?: Record<string, string>;
}

/** Sends one ping. Injected, so tests never talk to the internet. */
export type Push = (ping: Ping) => Promise<void>;

export interface Notice {
  /** The same key is only ever delivered once. */
  key: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  imageUrl?: string | null;
  data?: Record<string, string>;
  /** Without it, the notice waits in the inbox and no phone makes a sound. */
  ping?: { kind: PingKind; title: string; body: string };
}

const taken = (e: unknown) => (e as { code?: number }).code === 6;

/** Adds it to the person's inbox and pings them. The second time it does nothing, and says so. */
export async function notify(db: Firestore, push: Push, notice: Notice): Promise<boolean> {
  const { key, ping, ...rest } = notice;
  try {
    await db.doc(`notifications/${key.replace(/\//g, "_")}`).create({
      ...rest,
      imageUrl: rest.imageUrl ?? null,
      data: rest.data ?? {},
      read: false,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (e) {
    if (taken(e)) return false;
    throw e;
  }
  if (ping) await push({ ...ping, userId: rest.userId, type: rest.type, data: rest.data });
  return true;
}

/** A ping that leaves nothing in the inbox, such as a ring at the door. Once per key. */
export async function pingOnce(
  db: Firestore,
  push: Push,
  key: string,
  eventId: string,
  userIds: string[],
  ping: Omit<Ping, "userId">,
): Promise<void> {
  try {
    await db.doc(`pings/${key}`).create({ eventId, at: FieldValue.serverTimestamp() });
  } catch (e) {
    if (taken(e)) return;
    throw e;
  }
  await Promise.all([...new Set(userIds)].map((userId) => push({ ...ping, userId })));
}

export const membersOf = (db: Firestore, eventId: string) =>
  db.collection("eventMembers").where("eventId", "==", eventId);

export async function tellMembers(
  db: Firestore,
  push: Push,
  eventId: string,
  notice: Omit<Notice, "userId">,
  except: (string | undefined)[] = [],
): Promise<void> {
  const members = await rowsOf(membersOf(db, eventId));
  await Promise.all(
    members
      .filter((m) => !except.includes(m.userId))
      .map((m) => notify(db, push, { ...notice, key: `${notice.key}_${m.userId}`, userId: m.userId })),
  );
}

// -- refusing ----------------------------------------------------------------------

/** Refusals the app explains. `code` is the callable error code. */
export class Refused extends Error {
  constructor(
    readonly code:
      | "permission-denied"
      | "not-found"
      | "failed-precondition"
      | "invalid-argument"
      | "resource-exhausted",
    readonly reason: string,
    readonly left = 0,
  ) {
    super(reason);
  }
}

/** An id from the app, safe to put in a path. */
export function idFrom(value: unknown): string {
  if (typeof value !== "string" || !value || value.length > 200 || value.includes("/")) {
    throw new Refused("invalid-argument", "bad-request");
  }
  return value;
}

// -- people -------------------------------------------------------------------------

export async function blockedBetween(db: Firestore, a: string, b: string): Promise<boolean> {
  const docs = await db.getAll(db.doc(`blocks/${a}_${b}`), db.doc(`blocks/${b}_${a}`));
  return docs.some((d) => d.exists);
}

export function ageOn(birth: Date, day: Date): number {
  const before =
    day.getUTCMonth() < birth.getUTCMonth() ||
    (day.getUTCMonth() === birth.getUTCMonth() && day.getUTCDate() < birth.getUTCDate());
  return day.getUTCFullYear() - birth.getUTCFullYear() - (before ? 1 : 0);
}

/** Why an age limit keeps someone out, or null. The same 14 hours of grace as in the rules. */
export function ageProblem(minAge: number | null | undefined, account: DocumentData | undefined) {
  if (minAge == null) return null;
  if (!(account?.birthDate instanceof Timestamp)) return "age-needed";
  return ageOn(account.birthDate.toDate(), new Date(Date.now() + 14 * HOUR)) < minAge ? "too-young" : null;
}

// -- parties ------------------------------------------------------------------------

export const OVER = ["ended", "cancelled"];

export const isOver = (e: DocumentData, now = Date.now()) =>
  OVER.includes(e.status) || millis(e.endsAt) <= now;

export const hostsOf = (e: DocumentData): string[] => [e.hostId, ...((e.coHostIds as string[]) ?? [])];

const inZone = (at: number, zone: unknown, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: String(zone || "Europe/Athens") }).format(at);

export const clock = (at: number, e: DocumentData) =>
  inZone(at, e.timezone, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** When a party starts, on its own clock. */
export const partyTime = (e: DocumentData) => clock(millis(e.startsAt), e);

/** "Saturday, Koukaki." All a locked screen says about a party. */
export const dayAndArea = (e: DocumentData) =>
  `${[inZone(millis(e.startsAt), e.timezone, { weekday: "long" }), e.location?.approx?.areaLabel]
    .filter(Boolean)
    .join(", ")}.`;

/** When the address opens for guests who said yes. Null: right after approval. */
export const keyOpensAt = (e: DocumentData): number | null =>
  e.keyHour ? millis(e.startsAt) - e.keyHour.opensBefore * MINUTE : null;

export const JOB_MINUTES = 45;

/** From when until when, or null if the party has no such job. */
export function jobTimes(e: DocumentData, kind: string) {
  const minutes = e.jobs?.[kind];
  if (typeof minutes !== "number") return null;
  const startsAt = millis(e.startsAt) + minutes * MINUTE;
  return {
    kind,
    startsAt: Timestamp.fromMillis(startsAt),
    endsAt: Timestamp.fromMillis(startsAt + JOB_MINUTES * MINUTE),
  };
}

export const JOB_NAMES: Record<string, string> = {
  door: "the door",
  music: "the first music",
  introducer: "the introducer",
};
