/** The party a host is writing, before it is published. */
import dayjs from "dayjs";
import type { CreateEventInput } from "@/services/api";
import type {
  Amenity,
  EntryInfo,
  EventCategory,
  EventVisibility,
  GeoPointLite,
  MusicGenre,
  TipsyEvent,
  UserProfile,
} from "@/types/models";
import { copy } from "@/copy";
import { PARTY_EXTRAS } from "./extras";
import { JOB_MINUTES, USUAL_KEY_HOUR } from "./night";

/** In the order a host thinks: what, when and where, who. The last one can be skipped. */
export const STEPS = ["party", "place", "guests", "extras"] as const;
export type StepName = (typeof STEPS)[number];
export const STEP_TITLES: Record<StepName, string> = {
  party: copy.draft.theParty,
  place: copy.draft.whenAndWhere,
  guests: copy.draft.guests,
  extras: copy.draft.extras,
};

/** The rules hold these too: firebase/firestore.rules. */
export const LIMITS = {
  title: 60,
  description: 4000,
  address: 300,
  place: 100,
  postalCode: 20,
  dressCode: 100,
  rules: 2000,
  link: 2000,
} as const;

export interface EventDraft {
  step: number;
  title: string;
  description: string;
  category: EventCategory;
  coverUri: string | null;
  coverVideoUri: string | null;
  /** `coverUri` was taken out of the video. */
  coverFromVideo: boolean;
  startsAt: number;
  durationH: number;
  music: MusicGenre[];
  amenities: Amenity[];
  dressCode: string | null;
  playlistUrl: string;
  address: string;
  /** The host typed the address, so the map must not overwrite it. */
  addressTyped: boolean;
  areaLabel: string;
  city: string;
  postalCode: string;
  pin: GeoPointLite | null;
  /** The pin and the address are the same place, as far as we know. */
  pinChecked: boolean;
  hiddenUntilApproved: boolean;
  /** When a hidden address opens. Null: with the host's yes. */
  keyHour: TipsyEvent["keyHour"];
  /** Which bell, and how to get out again. */
  entry: EntryInfo;
  /** Small jobs for guests, in minutes after the start. */
  jobs: TipsyEvent["jobs"];
  /** What this party does without. */
  off: TipsyEvent["off"];
  capacity: number;
  minAge: number | null;
  visibility: EventVisibility;
  entryType: "free" | "paid";
  price: string;
  rulesText: string;
  /** The party this one follows. */
  previous: TipsyEvent["previous"];
}

export const newDraft = (now: number = Date.now()): EventDraft => ({
  step: 0,
  title: "",
  description: "",
  category: "house",
  coverUri: null,
  coverVideoUri: null,
  coverFromVideo: false,
  startsAt: dayjs(now).add(2, "day").hour(21).minute(0).second(0).millisecond(0).valueOf(),
  durationH: 5,
  music: [],
  amenities: [],
  dressCode: null,
  playlistUrl: "",
  address: "",
  addressTyped: false,
  areaLabel: "",
  city: "",
  postalCode: "",
  pin: null,
  pinChecked: false,
  hiddenUntilApproved: true,
  keyHour: USUAL_KEY_HOUR,
  entry: NO_ENTRY,
  jobs: {},
  off: [],
  capacity: 30,
  minAge: 18,
  visibility: "public",
  entryType: "free",
  price: "",
  rulesText: copy.draft.houseRules,
  previous: null,
});

export const NO_ENTRY: EntryInfo = { bell: null, floor: null, hint: null, exit: null };

/** Without the empty fields, or null when there is nothing to say. */
export function cleanEntry(entry: EntryInfo): EntryInfo | null {
  const tidy = (text: string | null) => text?.trim() || null;
  const clean = { bell: tidy(entry.bell), floor: tidy(entry.floor), hint: tidy(entry.hint), exit: tidy(entry.exit) };
  return Object.values(clean).some(Boolean) ? clean : null;
}

const MINUTES_A_DAY = 24 * 60;
/** Until then it is still the night before. */
const MORNING = 6 * 60;

/** How late a job may start, in minutes after the party: not after midnight, and it has to end with the party. -1: no jobs. */
export function latestJob({ startsAt, durationH }: Pick<EventDraft, "startsAt" | "durationH">): number {
  const start = dayjs(startsAt).hour() * 60 + dayjs(startsAt).minute();
  if (start < MORNING) return -1;
  return Math.min(MINUTES_A_DAY - start, durationH * 60 - JOB_MINUTES);
}

/** Those that still fit: the party may have moved since they were chosen. */
export function jobsOf(d: EventDraft): TipsyEvent["jobs"] {
  const latest = latestJob(d);
  if (d.entryType === "paid" || latest < 0) return {};
  return Object.fromEntries(Object.entries(d.jobs ?? {}).map(([kind, after]) => [kind, Math.min(after, latest)]));
}

/** When guests get to see the street. */
export type AddressOpens = "onTheDay" | "afterYes" | "public";
type Address = Pick<EventDraft, "hiddenUntilApproved" | "keyHour">;

export const addressOpens = (d: Address): AddressOpens =>
  !d.hiddenUntilApproved ? "public" : d.keyHour ? "onTheDay" : "afterYes";

export const openAddress = (how: AddressOpens): Address => ({
  hiddenUntilApproved: how !== "public",
  keyHour: how === "onTheDay" ? USUAL_KEY_HOUR : null,
});

const DAY = 24 * 3600_000;

/** A party as it is, to change it. */
export function draftOf(event: TipsyEvent): EventDraft {
  const { exact, address, postalCode, city, approx, hiddenUntilApproved } = event.location;
  const cents = event.entry.price ?? 0;
  return {
    ...newDraft(event.startsAt),
    title: event.title,
    description: event.description,
    category: event.category,
    coverUri: event.coverUrl,
    coverVideoUri: event.coverVideoUrl,
    startsAt: event.startsAt,
    durationH: (event.endsAt - event.startsAt) / 3600_000,
    music: event.music,
    amenities: event.amenities,
    dressCode: event.dressCode,
    playlistUrl: event.playlistUrl ?? "",
    address: address ?? "",
    addressTyped: !!address,
    areaLabel: approx.areaLabel,
    city,
    postalCode: postalCode ?? "",
    pin: exact ?? null,
    pinChecked: !!exact,
    hiddenUntilApproved,
    keyHour: event.keyHour,
    jobs: event.jobs,
    off: event.off,
    capacity: event.capacity,
    minAge: event.minAge,
    visibility: event.visibility,
    entryType: event.entry.type === "paid" ? "paid" : "free",
    price: cents ? (cents / 100).toFixed(cents % 100 ? 2 : 0) : "",
    rulesText: event.rules.join("\n"),
  };
}

/** A past party with everything it had, on the next such weekday at the same hour. */
export function draftFrom(event: TipsyEvent, now: number = Date.now()): EventDraft {
  const weeks = Math.max(0, Math.ceil((now + DAY - event.startsAt) / (7 * DAY)));
  const draft = draftOf(event);
  return {
    ...draft,
    startsAt: dayjs(event.startsAt).add(weeks, "week").valueOf(),
    durationH: Math.min(24, Math.max(1, Math.round(draft.durationH))),
    // A party that was called off never happened, so nothing follows it.
    previous:
      event.status === "cancelled"
        ? null
        : { id: event.id, title: event.title, startsAt: event.startsAt, albumShared: event.counts.media > 0 },
  };
}

/** "10", "10.50" and "10,50" in cents. Null for anything else, and for nothing. */
export function parsePrice(text: string): number | null {
  const clean = text.trim().replace(",", ".");
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(clean)) return null;
  const cents = Math.round(Number(clean) * 100);
  return cents > 0 ? cents : null;
}

export const linesOf = (text: string): string[] =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** What keeps the host from going on, in words. Null when the step is done. */
export function stepProblem(d: EventDraft, step: StepName, now: number = Date.now()): string | null {
  switch (step) {
    case "party":
      if (d.title.trim().length < 2) return copy.draft.giveItATitle;
      return null;
    case "place":
      if (d.startsAt <= now) return copy.draft.thatTimeHasPassed;
      if (!d.pin && !d.address.trim()) return copy.draft.sayWhereTheParty;
      if (d.address.trim().length <= 5) return copy.draft.addTheStreetAddress;
      if (d.city.trim().length < 2) return copy.draft.addTheCity;
      if (d.areaLabel.trim().length < 2) return copy.draft.addTheAreaGuests;
      if (!d.pin) return copy.draft.putThePinOn;
      if (!d.pinChecked) return copy.draft.checkThatThePin;
      return null;
    case "guests":
      if (d.entryType === "paid" && parsePrice(d.price) === null)
        return copy.draft.setAPriceAbove;
      return null;
    case "extras":
      if (d.playlistUrl.trim() && !/^https?:\/\/\S+$/i.test(d.playlistUrl.trim()))
        return copy.draft.pasteThePlaylistsFull;
      return null;
  }
}

/** The first step that isn't done, or -1. A draft can go stale: its date may have passed. */
export const firstUnfinished = (d: EventDraft, now?: number): number =>
  STEPS.findIndex((step) => stepProblem(d, step, now) !== null);

export function toEventInput(d: EventDraft): CreateEventInput {
  if (!d.pin) throw new Error("A party without a place");
  const paid = d.entryType === "paid";
  return {
    title: d.title.trim(),
    description: d.description.trim(),
    category: d.category,
    coverUrl: d.coverUri,
    coverVideoUrl: d.coverVideoUri,
    startsAt: d.startsAt,
    endsAt: d.startsAt + d.durationH * 3600_000,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Athens",
    capacity: d.capacity,
    minAge: d.minAge,
    rules: linesOf(d.rulesText),
    amenities: d.amenities,
    music: d.music,
    playlistUrl: d.playlistUrl.trim() || null,
    dressCode: d.dressCode,
    entry: {
      type: d.entryType,
      price: paid ? parsePrice(d.price) : null,
      currency: "EUR",
    },
    visibility: d.visibility,
    exactLocation: d.pin,
    address: d.address.trim(),
    city: d.city.trim(),
    postalCode: d.postalCode.trim(),
    areaLabel: d.areaLabel.trim(),
    hiddenUntilApproved: d.hiddenUntilApproved,
    keyHour: d.hiddenUntilApproved ? d.keyHour : null,
    jobs: jobsOf(d),
    // A draft from before there was a choice has none.
    off: PARTY_EXTRAS.filter((extra) => (d.off ?? []).includes(extra)),
    tags: [],
    previous: d.previous,
    // A draft from before there were bells has none.
    entryInfo: cleanEntry(d.entry ?? NO_ENTRY),
  };
}

/** What an edited party changes, and only that: the rest may have changed meanwhile. */
export function changesOf(before: EventDraft, after: EventDraft): Partial<Omit<CreateEventInput, "previous" | "entryInfo">> {
  // An old party can miss its pin. That shouldn't keep its host from fixing the title.
  const input = (d: EventDraft) => toEventInput({ ...d, pin: d.pin ?? { latitude: 0, longitude: 0 } });
  const was = input(before);
  const fixed = ["timezone", "tags", "previous", "entryInfo"];
  return Object.fromEntries(
    Object.entries(input(after)).filter(
      ([key, value]) =>
        !fixed.includes(key) && JSON.stringify(value) !== JSON.stringify(was[key as keyof CreateEventInput]),
    ),
  );
}

/** The party as others will see it, before it exists. */
export function previewOf(d: EventDraft, me: UserProfile): TipsyEvent {
  const { exactLocation, address: _address, areaLabel, city, postalCode: _postal, hiddenUntilApproved, entryInfo: _entry, ...rest } =
    toEventInput(d);
  return {
    ...rest,
    id: "preview",
    hostId: me.id,
    host: {
      displayName: me.displayName,
      handle: me.handle,
      avatarUrl: me.avatarUrl,
      isVerified: me.isVerified,
      rating: me.stats.rating,
    },
    gallery: [],
    counts: { approved: 1, pending: 0, interested: 0, media: 0 },
    maxAge: null,
    status: "upcoming",
    location: { approx: { ...exactLocation, areaLabel, radiusM: 0 }, city, hiddenUntilApproved },
    coHostIds: [],
    isFeatured: false,
    guestPreview: [],
    detailsHidden: false,
    albumOpenTo: [],
    keyHour: rest.keyHour ?? null,
    jobs: rest.jobs ?? {},
    jobsTaken: [],
    off: rest.off ?? [],
    createdAt: 0,
    updatedAt: 0,
  };
}
