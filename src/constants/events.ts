import type {
  Amenity,
  EventCategory,
  MusicGenre,
} from "@/types/models";
import type { IconName } from "@/components/icons/glyphs";
import type { PaintName } from "@/theme/palette";
import { copy } from "@/copy";

export interface CategoryMeta {
  id: EventCategory;
  label: string;
  icon: IconName;
  /** The color of its door, its wall and its place on the map. */
  paint: PaintName;
}

export const EVENT_CATEGORIES: CategoryMeta[] = [
  { id: "house", label: copy.kinds.houseParty, icon: "party", paint: "coral" },
  { id: "rooftop", label: copy.kinds.rooftop, icon: "rooftop", paint: "honey" },
  { id: "pool", label: copy.kinds.poolParty, icon: "pool", paint: "pool" },
  { id: "beach", label: copy.kinds.beach, icon: "beach", paint: "honey" },
  { id: "bbq", label: copy.kinds.bbq, icon: "bbq", paint: "coral" },
  { id: "clubbing", label: copy.kinds.clubbing, icon: "disco", paint: "lilac" },
  { id: "cocktail", label: copy.kinds.cocktailNight, icon: "cocktail", paint: "rose" },
  { id: "games", label: copy.kinds.gameNight, icon: "games", paint: "pistachio" },
  { id: "outdoor", label: copy.kinds.openAir, icon: "outdoor", paint: "pistachio" },
  { id: "boat", label: copy.kinds.boatParty, icon: "boat", paint: "pool" },
  { id: "festival", label: copy.kinds.festival, icon: "festival", paint: "rose" },
  { id: "afterparty", label: copy.kinds.afterparty, icon: "afterparty", paint: "lilac" },
];

export const categoryMeta = (id: EventCategory): CategoryMeta =>
  EVENT_CATEGORIES.find((c) => c.id === id) ?? EVENT_CATEGORIES[0];

export interface AmenityMeta {
  id: Amenity;
  label: string;
  icon: IconName;
}

export const AMENITIES: AmenityMeta[] = [
  { id: "pool", label: copy.kinds.pool, icon: "pool" },
  { id: "dj", label: copy.kinds.liveDj, icon: "dj" },
  { id: "food", label: copy.kinds.food, icon: "food" },
  { id: "drinks", label: copy.kinds.drinks, icon: "drinks" },
  { id: "byob", label: copy.kinds.byob, icon: "bottle" },
  { id: "games", label: copy.kinds.games, icon: "dice" },
  { id: "smoking", label: copy.kinds.smokingArea, icon: "smoking" },
  { id: "parking", label: copy.kinds.parking, icon: "parking" },
  { id: "dancefloor", label: copy.kinds.dancefloor, icon: "disco" },
  { id: "karaoke", label: copy.kinds.karaoke, icon: "mic" },
  { id: "photobooth", label: copy.kinds.photoBooth, icon: "camera" },
  { id: "hottub", label: copy.kinds.hotTub, icon: "hottub" },
  { id: "garden", label: copy.kinds.garden, icon: "garden" },
  { id: "view", label: copy.kinds.greatView, icon: "view" },
  { id: "soundsystem", label: copy.kinds.soundSystem, icon: "speaker" },
];

export const amenityMeta = (id: Amenity): AmenityMeta =>
  AMENITIES.find((a) => a.id === id) ?? { id, label: id, icon: "star" };

export interface MusicMeta {
  id: MusicGenre;
  label: string;
  icon: IconName;
}

export const MUSIC_GENRES: MusicMeta[] = [
  { id: "house", label: copy.kinds.house, icon: "piano" },
  { id: "techno", label: copy.kinds.techno, icon: "beat" },
  { id: "hiphop", label: copy.kinds.hipHop, icon: "mic" },
  { id: "rnb", label: "R&B", icon: "heart" },
  { id: "pop", label: copy.kinds.pop, icon: "star" },
  { id: "latin", label: copy.kinds.latin, icon: "flower" },
  { id: "afrobeats", label: copy.kinds.afrobeats, icon: "drum" },
  { id: "rock", label: copy.kinds.rock, icon: "guitar" },
  { id: "indie", label: copy.kinds.indie, icon: "music" },
  { id: "disco", label: copy.kinds.disco, icon: "disco" },
  { id: "greek", label: copy.kinds.greek, icon: "greek" },
  { id: "mixed", label: copy.kinds.openFormat, icon: "mixed" },
];

export const musicMeta = (id: MusicGenre): MusicMeta =>
  MUSIC_GENRES.find((m) => m.id === id) ?? MUSIC_GENRES[MUSIC_GENRES.length - 1];

export const REACTION_EMOJIS = ["🔥", "🎉", "😍", "🤩", "🍻", "💜", "😂", "🙌"];

export const DISTANCE_STEPS_KM = [5, 10, 25, 50, 100, 0] as const; // 0 = unlimited

export const DRESS_CODES = [
  "Casual",
  "Smart Casual",
  "Beachwear",
  "All White",
  "Neon / Glow",
  "Black Tie",
  "Costume",
  "Anything goes",
];

const INTEREST_SIGNS: [RegExp, IconName][] = [
  [/wine|whisky/i, "bottle"],
  [/mixology|beer/i, "drinks"],
  [/photo/i, "camera"],
  [/sail|diving/i, "boat"],
  [/board|poker/i, "dice"],
  [/sound|synth|production|vinyl/i, "speaker"],
  [/camping/i, "festival"],
];

const INTEREST_ART: [RegExp, EventCategory][] = [
  [/house|techno|vinyl|synth|sound|production/i, "house"],
  [/disco|neon|salsa|latin|danc/i, "clubbing"],
  [/wine|whisky|mixology|cocktail/i, "cocktail"],
  [/pool|diving/i, "pool"],
  [/sail/i, "boat"],
  [/bbq|beer/i, "bbq"],
  [/board|poker|games/i, "games"],
  [/rooftop/i, "rooftop"],
  [/festival|indie|rock/i, "festival"],
  [/camping|travel|hik/i, "outdoor"],
];

/** What hangs on someone's wall when they have no photo there: the first thing they're into that we can draw. */
export const interestArt = (interests: string[]): EventCategory | undefined => {
  for (const interest of interests) {
    const art = INTEREST_ART.find(([sign]) => sign.test(interest));
    if (art) return art[1];
  }
  return undefined;
};

/** Interests are saved as words. Null when nothing we have fits: a sign that says nothing is worse than none. */
export const interestIcon = (interest: string): IconName | null => {
  const known = [...MUSIC_GENRES, ...EVENT_CATEGORIES];
  const words = interest.toLowerCase();
  return (
    known.find(({ label }) => label === interest)?.icon ??
    known.find(({ label }) => words.includes(label.split(" ")[0].toLowerCase()))?.icon ??
    INTEREST_SIGNS.find(([sign]) => sign.test(interest))?.[1] ??
    null
  );
};
