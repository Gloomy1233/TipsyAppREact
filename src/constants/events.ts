import type {
  Amenity,
  EventCategory,
  MusicGenre,
} from "@/types/models";
import type { IconName } from "@/components/icons/glyphs";
import type { PaintName } from "@/theme/palette";

export interface CategoryMeta {
  id: EventCategory;
  label: string;
  icon: IconName;
  /** The color of its door, its wall and its place on the map. */
  paint: PaintName;
}

export const EVENT_CATEGORIES: CategoryMeta[] = [
  { id: "house", label: "House Party", icon: "door", paint: "coral" },
  { id: "rooftop", label: "Rooftop", icon: "rooftop", paint: "honey" },
  { id: "pool", label: "Pool Party", icon: "pool", paint: "pool" },
  { id: "beach", label: "Beach", icon: "beach", paint: "honey" },
  { id: "bbq", label: "BBQ", icon: "bbq", paint: "coral" },
  { id: "clubbing", label: "Clubbing", icon: "disco", paint: "lilac" },
  { id: "cocktail", label: "Cocktail Night", icon: "cocktail", paint: "rose" },
  { id: "games", label: "Game Night", icon: "games", paint: "pistachio" },
  { id: "outdoor", label: "Open Air", icon: "outdoor", paint: "pistachio" },
  { id: "boat", label: "Boat Party", icon: "boat", paint: "pool" },
  { id: "festival", label: "Festival", icon: "festival", paint: "rose" },
  { id: "afterparty", label: "Afterparty", icon: "afterparty", paint: "lilac" },
];

export const categoryMeta = (id: EventCategory): CategoryMeta =>
  EVENT_CATEGORIES.find((c) => c.id === id) ?? EVENT_CATEGORIES[0];

export interface AmenityMeta {
  id: Amenity;
  label: string;
  icon: IconName;
}

export const AMENITIES: AmenityMeta[] = [
  { id: "pool", label: "Pool", icon: "pool" },
  { id: "dj", label: "Live DJ", icon: "dj" },
  { id: "food", label: "Food", icon: "food" },
  { id: "drinks", label: "Drinks", icon: "drinks" },
  { id: "byob", label: "BYOB", icon: "bottle" },
  { id: "games", label: "Games", icon: "dice" },
  { id: "smoking", label: "Smoking Area", icon: "smoking" },
  { id: "parking", label: "Parking", icon: "parking" },
  { id: "dancefloor", label: "Dancefloor", icon: "disco" },
  { id: "karaoke", label: "Karaoke", icon: "mic" },
  { id: "photobooth", label: "Photo Booth", icon: "camera" },
  { id: "hottub", label: "Hot Tub", icon: "hottub" },
  { id: "garden", label: "Garden", icon: "garden" },
  { id: "view", label: "Great View", icon: "view" },
  { id: "soundsystem", label: "Sound System", icon: "speaker" },
];

export const amenityMeta = (id: Amenity): AmenityMeta =>
  AMENITIES.find((a) => a.id === id) ?? { id, label: id, icon: "star" };

export interface MusicMeta {
  id: MusicGenre;
  label: string;
  icon: IconName;
}

export const MUSIC_GENRES: MusicMeta[] = [
  { id: "house", label: "House", icon: "piano" },
  { id: "techno", label: "Techno", icon: "beat" },
  { id: "hiphop", label: "Hip-Hop", icon: "mic" },
  { id: "rnb", label: "R&B", icon: "heart" },
  { id: "pop", label: "Pop", icon: "star" },
  { id: "latin", label: "Latin", icon: "flower" },
  { id: "afrobeats", label: "Afrobeats", icon: "drum" },
  { id: "rock", label: "Rock", icon: "guitar" },
  { id: "indie", label: "Indie", icon: "music" },
  { id: "disco", label: "Disco", icon: "disco" },
  { id: "greek", label: "Greek", icon: "greek" },
  { id: "mixed", label: "Open Format", icon: "mixed" },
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
