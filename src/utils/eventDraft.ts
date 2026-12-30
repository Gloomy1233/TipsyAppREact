/** The party a host is writing, before it is published. */
import dayjs from "dayjs";
import type { CreateEventInput } from "@/services/api";
import type {
  Amenity,
  EventCategory,
  EventVisibility,
  GeoPointLite,
  MusicGenre,
} from "@/types/models";

export const STEPS = ["Basics", "Vibe", "Where", "Rules"] as const;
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
}

export const newDraft = (now: number = Date.now()): EventDraft => ({
  step: 0,
  title: "",
  description: "",
  category: "house",
  coverUri: null,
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
});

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
    case "Basics":
      if (d.title.trim().length < 4) return "Give it a title of at least 4 letters";
      if (d.description.trim().length < 20) return "Tell guests a bit more, at least 20 characters";
      if (d.startsAt <= now) return "That time has passed. Pick a later one";
      return null;
    case "Vibe":
      if (d.music.length === 0) return "Pick at least one kind of music";
      if (d.playlistUrl.trim() && !/^https?:\/\/\S+$/i.test(d.playlistUrl.trim()))
        return "Paste the playlist's full link, starting with https://";
      return null;
    case "Where":
      if (d.address.trim().length <= 5) return "Add the street address";
      if (d.city.trim().length < 2) return "Add the city";
      if (d.areaLabel.trim().length < 2) return "Add the area guests will see";
      if (!d.pin) return "Put the pin on the map where the party is";
      if (!d.pinChecked) return "Check that the pin is at this address";
      return null;
    case "Rules":
      if (d.entryType === "paid" && parsePrice(d.price) === null)
        return "Set a price above 0, like 10 or 10,50";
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
  };
}
