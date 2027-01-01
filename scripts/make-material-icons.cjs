/**
 * Writes src/components/icons/material.ts: the icons of the Material look.
 *
 * Google's Material Symbols, Rounded, weight 400 (Apache License 2.0), outlined
 * and filled. They are used as they are: no paint, no drawing of our own.
 * The package is large and only needed here, so it is not in package.json:
 *
 *   npm i --prefix <some folder> @material-symbols/svg-400@0.51.0
 *   node scripts/make-material-icons.cjs <some folder>
 *
 * A new icon goes in `scripts/make-icons.cjs` first, then in SYMBOLS here.
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const from = path.join(process.argv[2] ?? "", "node_modules/@material-symbols/svg-400/rounded");
if (!fs.existsSync(from)) throw new Error("Give the folder that holds @material-symbols/svg-400");

const SYMBOLS = {
  door: "door_front", doorOpen: "door_open", key: "key", lock: "lock", unlock: "lock_open",
  again: "repeat", video: "movie", brush: "brush", neon: "bolt", material: "interests", knock: "waving_hand",
  home: "home", explore: "explore", map: "map", list: "view_agenda", place: "location_on",
  back: "arrow_back", forward: "chevron_right", search: "search", filters: "tune", settings: "settings",
  chats: "chat_bubble", person: "person", people: "group", addPerson: "person_add", isFriend: "how_to_reg",
  send: "send", reply: "reply", bell: "notifications", announce: "campaign", at: "alternate_email",
  heart: "favorite", mail: "mail", inbox: "inbox", plus: "add", minus: "remove", more: "more_vert",
  close: "close", check: "check", read: "done_all", edit: "edit", copy: "content_copy",
  camera: "photo_camera", photo: "image", addPhoto: "add_photo_alternate", remove: "delete", retry: "refresh",
  signOut: "logout", show: "visibility", hide: "visibility_off", flag: "flag", play: "play_arrow", pause: "pause",
  soundOn: "volume_up", soundOff: "volume_off", pinned: "keep", calendar: "calendar_month", clock: "schedule",
  ticket: "confirmation_number", dress: "checkroom", cake: "cake", live: "sensors", numbers: "bar_chart",
  star: "star", party: "celebration", verified: "verified", safe: "shield", alert: "warning", info: "info",
  noSignal: "wifi_off", sun: "light_mode", moon: "dark_mode", phone: "mobile", rooftop: "apartment",
  pool: "pool", beach: "beach_access", bbq: "outdoor_grill", disco: "nightlife", cocktail: "local_bar",
  games: "sports_esports", outdoor: "park", boat: "sailing", festival: "festival", afterparty: "bedtime",
  dj: "headphones", food: "local_pizza", drinks: "local_drink", bottle: "liquor", dice: "casino",
  smoking: "smoking_rooms", parking: "local_parking", mic: "mic", hottub: "hot_tub", garden: "yard",
  view: "wb_twilight", speaker: "speaker", music: "music_note", piano: "piano", beat: "graphic_eq",
  drum: "album", guitar: "queue_music", flower: "local_florist", greek: "account_balance", mixed: "equalizer",
  // The games
  cards: "playing_cards", hot: "local_fire_department", vote: "how_to_vote", split: "call_split",
  timer: "timer", water: "water_drop", trophy: "trophy", sparkle: "star_shine", mask: "theater_comedy", help: "help",
};

const names = [...fs.readFileSync(path.join(root, "src/components/icons/glyphs.ts"), "utf8").matchAll(/^ {2}(\w+): \{/gm)].map((m) => m[1]);
const missing = names.filter((n) => !SYMBOLS[n]);
if (missing.length) throw new Error(`No Material symbol for: ${missing.join(", ")}`);

const read = (file) => {
  const full = path.join(from, `${file}.svg`);
  if (!fs.existsSync(full)) throw new Error(`There is no symbol called ${file}`);
  return [...fs.readFileSync(full, "utf8").matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join("");
};
const rows = names.map((n) => {
  const line = read(SYMBOLS[n]);
  const fill = read(`${SYMBOLS[n]}-fill`);
  return `  ${n}: ${JSON.stringify(fill === line ? [line] : [line, fill])},`;
});

fs.writeFileSync(
  path.join(root, "src/components/icons/material.ts"),
  `// Written by scripts/make-material-icons.cjs. Change it there.
// Material Symbols by Google, Apache License 2.0. On a grid of 0 -960 960 960.
import type { IconName } from "./glyphs";

/** The outline, and the filled one if it is another drawing. */
export const MATERIAL: Record<IconName, readonly [string, string?]> = {
${rows.join("\n")}
};
`,
);
console.log(`${names.length} icons`);
