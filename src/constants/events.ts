import type {
  Amenity,
  EventCategory,
  MusicGenre,
} from "@/types/models";

export interface CategoryMeta {
  id: EventCategory;
  label: string;
  emoji: string;
  /** Gradient pair used on category chips & covers. */
  gradient: [string, string];
}

export const EVENT_CATEGORIES: CategoryMeta[] = [
  { id: "house", label: "House Party", emoji: "🏠", gradient: ["#8B5CF6", "#6366F1"] },
  { id: "rooftop", label: "Rooftop", emoji: "🌆", gradient: ["#F59E0B", "#EF4444"] },
  { id: "pool", label: "Pool Party", emoji: "🏊", gradient: ["#06B6D4", "#3B82F6"] },
  { id: "beach", label: "Beach", emoji: "🏖️", gradient: ["#FBBF24", "#F97316"] },
  { id: "bbq", label: "BBQ", emoji: "🍖", gradient: ["#EF4444", "#B91C1C"] },
  { id: "clubbing", label: "Clubbing", emoji: "🪩", gradient: ["#D946EF", "#8B5CF6"] },
  { id: "cocktail", label: "Cocktail Night", emoji: "🍸", gradient: ["#EC4899", "#BE185D"] },
  { id: "games", label: "Game Night", emoji: "🎮", gradient: ["#10B981", "#059669"] },
  { id: "outdoor", label: "Open Air", emoji: "🌲", gradient: ["#22C55E", "#15803D"] },
  { id: "boat", label: "Boat Party", emoji: "⛵", gradient: ["#0EA5E9", "#0369A1"] },
  { id: "festival", label: "Festival", emoji: "🎪", gradient: ["#F472B6", "#C026D3"] },
  { id: "afterparty", label: "Afterparty", emoji: "🌙", gradient: ["#6366F1", "#312E81"] },
];

export const categoryMeta = (id: EventCategory): CategoryMeta =>
  EVENT_CATEGORIES.find((c) => c.id === id) ?? EVENT_CATEGORIES[0];

export interface AmenityMeta {
  id: Amenity;
  label: string;
  emoji: string;
}

export const AMENITIES: AmenityMeta[] = [
  { id: "pool", label: "Pool", emoji: "🏊" },
  { id: "dj", label: "Live DJ", emoji: "🎧" },
  { id: "food", label: "Food", emoji: "🍕" },
  { id: "drinks", label: "Drinks", emoji: "🍹" },
  { id: "byob", label: "BYOB", emoji: "🍾" },
  { id: "games", label: "Games", emoji: "🎯" },
  { id: "smoking", label: "Smoking Area", emoji: "🚬" },
  { id: "parking", label: "Parking", emoji: "🅿️" },
  { id: "dancefloor", label: "Dancefloor", emoji: "🪩" },
  { id: "karaoke", label: "Karaoke", emoji: "🎤" },
  { id: "photobooth", label: "Photo Booth", emoji: "📸" },
  { id: "hottub", label: "Hot Tub", emoji: "♨️" },
  { id: "garden", label: "Garden", emoji: "🌿" },
  { id: "view", label: "Great View", emoji: "🌇" },
  { id: "soundsystem", label: "Sound System", emoji: "🔊" },
];

export const amenityMeta = (id: Amenity): AmenityMeta =>
  AMENITIES.find((a) => a.id === id) ?? { id, label: id, emoji: "✨" };

export interface MusicMeta {
  id: MusicGenre;
  label: string;
  emoji: string;
}

export const MUSIC_GENRES: MusicMeta[] = [
  { id: "house", label: "House", emoji: "🏡" },
  { id: "techno", label: "Techno", emoji: "🤖" },
  { id: "hiphop", label: "Hip-Hop", emoji: "🎤" },
  { id: "rnb", label: "R&B", emoji: "💜" },
  { id: "pop", label: "Pop", emoji: "🎀" },
  { id: "latin", label: "Latin", emoji: "💃" },
  { id: "afrobeats", label: "Afrobeats", emoji: "🥁" },
  { id: "rock", label: "Rock", emoji: "🎸" },
  { id: "indie", label: "Indie", emoji: "🌈" },
  { id: "disco", label: "Disco", emoji: "🪩" },
  { id: "greek", label: "Greek", emoji: "🇬🇷" },
  { id: "mixed", label: "Open Format", emoji: "🎛️" },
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
