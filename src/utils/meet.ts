/** What the screens make of a room: whose turn it is, which squares are found, who met whom. */
import { copy } from "@/copy";
import { shuffled } from "./games";
import { SQUARES, WINDOWS, type Meet, type MeetStreet } from "./meetRoom";

/** How long the people somebody met stay on the party's page. The server deletes them then. */
export const MET_KEPT_MS = 7 * 24 * 3_600_000;

export const otherOf = (meet: Meet, me: string): string => meet.userIds.find((id) => id !== me) ?? me;
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] || copy.meet.someone;
/** The first name of whoever it is with. */
export const nameIn = (meet: Meet, me: string): string => firstName(meet.people[otherOf(meet, me)]?.name ?? "");

const isOn = (m: Meet, now: number) => m.endsAt > now && (m.state === "open" || m.state === "asked");

/** Who I was sent to, while it goes on. */
export const pairWith = (meets: Meet[], now: number): Meet | null => meets.find((m) => m.kind === "pair" && isOn(m, now)) ?? null;
/** Questions that wait for me. */
export const askedOf = (meets: Meet[], me: string, now: number): Meet[] =>
  meets.filter((m) => m.state === "asked" && m.userIds[1] === me && isOn(m, now)).sort((a, b) => a.at - b.at);
/** A duel that I asked for, or that is on. */
export const duelOf = (meets: Meet[], me: string, now: number): Meet | null =>
  meets.find((m) => m.kind === "duel" && isOn(m, now) && (m.state === "open" || m.userIds[0] === me)) ?? null;

/** The same nine for one person all night, and other ones for the next. */
export function squaresOf(eventId: string, userId: string): string[] {
  const { squares } = copy.meet.decks;
  const seed = [...`${eventId}${userId}`].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
  return shuffled(squares.length, seed % 1_000_000)
    .slice(0, SQUARES)
    .map((i) => squares[i]!);
}

export interface Square {
  text: string;
  state: "free" | "asked" | "found";
  /** Whose face is on it. */
  who: { id: string; name: string; avatarUrl: string | null } | null;
}

/** My card. `no` was a wrong guess, so the square is free again. */
export function cardOf(eventId: string, me: string, meets: Meet[], now: number): Square[] {
  const mine = meets.filter((m) => m.kind === "face" && m.userIds[0] === me);
  return squaresOf(eventId, me).map((text, i) => {
    const found = mine.find((m) => m.card === i && m.state === "done");
    const asked = mine.find((m) => m.card === i && isOn(m, now));
    const meet = found ?? asked;
    if (!meet) return { text, state: "free", who: null };
    const id = otherOf(meet, me);
    const { name = "", avatarUrl = null } = meet.people[id] ?? {};
    return { text, state: found ? "found" : "asked", who: { id, name, avatarUrl } };
  });
}

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];
/** Squares that are part of a row of three. */
export const inRow = (card: Square[]): Set<number> =>
  new Set(LINES.filter((line) => line.every((i) => card[i]?.state === "found")).flat());

/** The house that is being lit, and how far it is. Full stays full until the next window. */
export function houseOf(lights: number): { number: number; lit: number } {
  if (lights === 0) return { number: 1, lit: 0 };
  return { number: Math.ceil(lights / WINDOWS), lit: ((lights - 1) % WINDOWS) + 1 };
}

/** The five who met the most, and me if I'm not among them. Nobody is last on a list here. */
export function boardOf(street: MeetStreet, me: string) {
  const ranked = street.people.filter((p) => p.lights > 0).sort((a, b) => b.lights - a.lights || a.name.localeCompare(b.name));
  // The same number of windows, the same place.
  const placed = ranked.map((p) => ({ ...p, place: 1 + ranked.filter((x) => x.lights > p.lights).length }));
  const top = placed.slice(0, 5);
  const mine = placed.find((p) => p.userId === me);
  return mine && !top.includes(mine) ? [...top, mine] : top;
}

export interface MetPerson {
  id: string;
  name: string;
  avatarUrl: string | null;
  how: Meet["kind"];
}
/** Everybody I met tonight, once each, the latest first. */
export function peopleMet(meets: Meet[], me: string): MetPerson[] {
  const people = new Map<string, MetPerson>();
  for (const m of meets.filter((x) => x.state === "done").sort((a, b) => b.at - a.at)) {
    const id = otherOf(m, me);
    if (people.has(id)) continue;
    const { name = "", avatarUrl = null } = m.people[id] ?? {};
    people.set(id, { id, name, avatarUrl, how: m.kind });
  }
  return [...people.values()];
}
