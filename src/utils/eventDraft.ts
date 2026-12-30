/** The party a host is writing, before it is published. */
import dayjs from "dayjs";
import type { CreateEventInput } from "@/services/api";
import type {
  Amenity,
  EventCategory,
  EventVisibility,
  GeoPointLite,
  MusicGenre,
  TipsyEvent,
  UserProfile,
} from "@/types/models";

/** In the order a host thinks: what, when and where, who. The last one can be skipped. */
export const STEPS = ["The party", "When and where", "Guests", "Extras"] as const;
export type StepName = (typeof STEPS)[number];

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
  capacity: 30,
  minAge: 18,
  visibility: "public",
  entryType: "free",
  price: "",
  rulesText: "Respect the space\nNo photos without consent",
  previous: null,
});

const DAY = 24 * 3600_000;

/** A past party with everything it had, on the next such weekday at the same hour. */
export function draftFrom(event: TipsyEvent, now: number = Date.now()): EventDraft {
  const weeks = Math.max(0, Math.ceil((now + DAY - event.startsAt) / (7 * DAY)));
  const { exact, address, postalCode, city, approx, hiddenUntilApproved } = event.location;
  const cents = event.entry.price ?? 0;
  return {
    ...newDraft(now),
    title: event.title,
    description: event.description,
    category: event.category,
    coverUri: event.coverUrl,
    coverVideoUri: event.coverVideoUrl,
    startsAt: dayjs(event.startsAt).add(weeks, "week").valueOf(),
    durationH: Math.min(24, Math.max(1, Math.round((event.endsAt - event.startsAt) / 3600_000))),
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
    capacity: event.capacity,
    minAge: event.minAge,
    visibility: event.visibility,
    entryType: event.entry.type === "paid" ? "paid" : "free",
    price: cents ? (cents / 100).toFixed(cents % 100 ? 2 : 0) : "",
    rulesText: event.rules.join("\n"),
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
    case "The party":
      if (d.title.trim().length < 4) return "Give it a title of at least 4 letters";
      if (d.description.trim().length < 20) return "Tell guests a bit more, at least 20 characters";
      return null;
    case "When and where":
      if (d.startsAt <= now) return "That time has passed. Pick a later one";
      if (!d.pin && !d.address.trim()) return "Say where the party is";
      if (d.address.trim().length <= 5) return "Add the street address";
      if (d.city.trim().length < 2) return "Add the city";
      if (d.areaLabel.trim().length < 2) return "Add the area guests will see";
      if (!d.pin) return "Put the pin on the map where the party is";
      if (!d.pinChecked) return "Check that the pin is at this address";
      return null;
    case "Guests":
      if (d.entryType === "paid" && parsePrice(d.price) === null)
        return "Set a price above 0, like 10 or 10,50";
      return null;
    case "Extras":
      if (d.playlistUrl.trim() && !/^https?:\/\/\S+$/i.test(d.playlistUrl.trim()))
        return "Paste the playlist's full link, starting with https://";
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
    tags: [],
    previous: d.previous,
  };
}

/** The party as others will see it, before it exists. */
export function previewOf(d: EventDraft, me: UserProfile): TipsyEvent {
  const { exactLocation, address: _address, areaLabel, city, postalCode: _postal, hiddenUntilApproved, ...rest } =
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
    createdAt: 0,
    updatedAt: 0,
  };
}
