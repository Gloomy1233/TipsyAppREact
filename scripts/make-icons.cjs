/**
 * Draws Tipsy's icon set: `npm run icons` writes src/components/icons/glyphs.ts.
 *
 * Every icon is an ink line from Lucide (ISC license) plus one patch of paint,
 * printed a little off the line, and one movement from the same short list.
 * To add an icon, add a line to ICONS and run it again.
 *
 *   name: [lucide id or own shapes, { patch, paint, move, parts, at, by }]
 *
 * patch: which shapes get painted (numbers), or a path of its own. None = line only.
 * paint: its usual color.   move: swing, turn, knock, light, travel or draw.
 * parts: which shapes move. None = all.   at: the hinge, on the 24 x 24 grid.
 * by: degrees for turn, [x, y] for travel.
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const lucide = path.join(root, "node_modules/lucide-react-native/dist/esm/icons");

const p = (d) => ["path", { d }];
/** Ours: Lucide has no arched door, and the door is the app. */
const DOOR = [p("M5 21V10a7 7 0 0 1 14 0v11"), p("M2 21h20"), p("M15 14h.01")];
const DOOR_OPEN = [p("M5 21V10a7 7 0 0 1 14 0v11"), p("M2 21h20"), p("M5 21V10a7 7 0 0 1 7-7v15.5z"), p("M9.5 12h.01")];
const DISCO = [
  p("M12 2v3"),
  ["circle", { cx: 12, cy: 13.5, r: 8.5 }],
  p("M3.5 13.5h17"),
  p("M12 5c-5 4.500-5 12.500 0 17"),
  p("M12 5c5 4.500 5 12.500 0 17"),
];

const ICONS = {
  // The door and the ways in
  door: [DOOR, { patch: "M5 21V10a7 7 0 0 1 14 0v11z", paint: "coral", move: "knock" }],
  doorOpen: [DOOR_OPEN, { patch: "M12 3a7 7 0 0 1 7 7v11h-7z", paint: "honey", move: "light" }],
  key: ["key-round", { patch: "M22 8.500a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0z", paint: "honey", move: "swing", at: [16, 8] }],
  lock: ["lock", { patch: [0], paint: "honey", move: "travel", parts: [1], by: [0, 1.5] }],
  unlock: ["lock-open", { patch: [0], paint: "pistachio", move: "swing", parts: [1], at: [7, 11] }],
  // Again, on film, and the two looks of the app
  again: ["repeat", { move: "travel", by: [2, 0] }],
  video: ["clapperboard", { patch: [3], paint: "rose", move: "swing", parts: [0, 1, 2], at: [3, 11] }],
  brush: ["paintbrush", { patch: [2], paint: "lilac", move: "swing", at: [20, 4] }],
  neon: ["zap", { patch: [0], paint: "honey", move: "light" }],
  material: ["shapes", { patch: [0], paint: "pool", move: "turn", by: 90, at: [12, 12] }],
  knock: ["hand-fist", { patch: "M4 8h16v5a8 8 0 0 1-16 0z", paint: "coral", move: "knock" }],

  // Finding your way
  home: ["house", { patch: [1], paint: "honey", move: "light" }],
  explore: ["compass", { patch: [0], paint: "pool", move: "turn", parts: [1] }],
  map: ["map", { patch: [0], paint: "pistachio", move: "knock" }],
  list: ["layout-list", { patch: [0, 1], paint: "lilac", move: "knock" }],
  place: ["map-pin", { patch: [0], paint: "coral", move: "travel", by: [0, -3] }],
  back: ["chevron-left", { move: "travel", by: [-3, 0] }],
  forward: ["chevron-right", { move: "travel", by: [3, 0] }],
  search: ["search", { patch: [1], paint: "pool", move: "swing", at: [11, 11] }],
  filters: ["sliders-horizontal", { move: "travel", parts: [2, 3, 7], by: [3, 0] }],
  settings: ["settings", { patch: [0], paint: "lilac", move: "turn", by: 90 }],

  // People and talking
  chats: ["message-circle", { patch: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z", paint: "rose", move: "swing", at: [4, 21] }],
  person: ["user", { patch: [1], paint: "lilac", move: "travel", parts: [1], by: [0, -2] }],
  people: ["users", { patch: [3], paint: "lilac", move: "travel", parts: [3, 1], by: [0, -2] }],
  addPerson: ["user-plus", { patch: [1], paint: "lilac", move: "turn", parts: [2, 3], at: [19, 11], by: 180 }],
  isFriend: ["user-check", { patch: "M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z", paint: "pistachio", move: "knock" }],
  send: ["send", { patch: [0], paint: "coral", move: "travel", by: [3, -3] }],
  reply: ["reply", { move: "travel", by: [-3, 0] }],
  bell: ["bell", { patch: [1], paint: "honey", move: "swing", at: [12, 3] }],
  announce: ["megaphone", { patch: [0], paint: "honey", move: "swing", at: [6, 11] }],
  at: ["at-sign", { patch: [0], paint: "rose", move: "turn" }],
  heart: ["heart", { patch: [0], paint: "rose", move: "knock" }],
  mail: ["mail", { patch: [1], paint: "rose", move: "knock" }],
  inbox: ["inbox", { patch: [1], paint: "lilac", move: "knock" }],

  // Doing things
  plus: ["plus", { move: "turn", by: 180 }],
  minus: ["minus", { move: "knock" }],
  more: ["ellipsis", { move: "travel", by: [2, 0] }],
  close: ["x", { move: "turn", by: 90 }],
  check: ["check", { move: "draw" }],
  read: ["check-check", { move: "draw" }],
  edit: ["pencil", { patch: [0], paint: "honey", move: "swing", at: [3, 21] }],
  copy: ["copy", { patch: [0], paint: "pool", move: "travel", parts: [0], by: [2, 2] }],
  camera: ["camera", { patch: [0], paint: "pool", move: "knock", parts: [1], at: [12, 13] }],
  photo: ["image", { patch: [0], paint: "pool", move: "knock" }],
  addPhoto: ["image-plus", { patch: "M3 5a2 2 0 0 1 2-2h7.500l8.500 8.500V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", paint: "pool", move: "turn", parts: [0, 1], at: [19, 5], by: 180 }],
  remove: ["trash-2", { patch: [2], paint: "coral", move: "swing", parts: [3, 4], at: [4, 6] }],
  retry: ["rotate-cw", { move: "turn" }],
  signOut: ["log-out", { patch: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4z", paint: "coral", move: "travel", parts: [0, 1], by: [3, 0] }],
  show: ["eye", { patch: [0], paint: "lilac", move: "knock", parts: [1], at: [12, 12] }],
  hide: ["eye-off", { move: "knock" }],
  flag: ["flag", { patch: [0], paint: "coral", move: "swing", at: [4, 22] }],
  play: ["play", { patch: [0], paint: "rose", move: "knock" }],
  pause: ["pause", { patch: [0, 1], paint: "rose", move: "knock" }],
  soundOn: ["volume-2", { patch: [0], paint: "lilac", move: "travel", parts: [1, 2], by: [1.5, 0] }],
  soundOff: ["volume-x", { patch: [0], paint: "lilac", move: "knock", parts: [1, 2], at: [19, 12] }],
  pinned: ["pin", { patch: [1], paint: "honey", move: "travel", by: [0, 2] }],

  // The party
  calendar: ["calendar-days", { patch: [2], paint: "lilac", move: "knock" }],
  clock: ["clock-3", { patch: [0], paint: "honey", move: "turn", parts: [1] }],
  ticket: ["ticket", { patch: [0], paint: "pistachio", move: "swing", at: [12, 12] }],
  dress: ["shirt", { patch: [0], paint: "rose", move: "swing", at: [12, 2] }],
  cake: ["cake", { patch: [0], paint: "rose", move: "light" }],
  live: ["radio", { patch: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z", paint: "honey", move: "light" }],
  numbers: ["chart-no-axes-column", { move: "travel", by: [0, -2] }],
  star: ["star", { patch: [0], paint: "honey", move: "turn", by: 72 }],
  party: ["party-popper", { patch: [0, 8], paint: "rose", move: "swing", at: [2, 22] }],

  // How things are
  verified: ["badge-check", { patch: [0], paint: "pool", move: "draw", parts: [1] }],
  safe: ["shield-check", { patch: [0], paint: "pistachio", move: "draw", parts: [1] }],
  alert: ["triangle-alert", { patch: [0], paint: "honey", move: "knock" }],
  info: ["info", { patch: [0], paint: "pool", move: "knock" }],
  noSignal: ["wifi-off", { move: "light" }],
  sun: ["sun", { patch: [0], paint: "honey", move: "turn", by: 90 }],
  moon: ["moon", { patch: [0], paint: "lilac", move: "swing", at: [12, 12] }],
  phone: ["smartphone", { patch: [0], paint: "pool", move: "knock" }],

  // Kinds of party. "house" is the door itself.
  rooftop: ["building-2", { patch: [4], paint: "honey", move: "light" }],
  pool: ["waves-ladder", { patch: "M2 18c.6.5 1.200 1 2.500 1 2.500 0 2.500-2 5-2 2.600 0 2.400 2 5 2 2.500 0 2.500-2 5-2 1.300 0 1.900.5 2.500 1v3H2z", paint: "pool", move: "travel", parts: [1], by: [2, 0] }],
  beach: ["tree-palm", { patch: [2, 3], paint: "honey", move: "swing", at: [12, 22] }],
  bbq: ["flame", { patch: [0], paint: "coral", move: "light" }],
  disco: [DISCO, { patch: [1], paint: "lilac", move: "swing", at: [12, 2] }],
  cocktail: ["martini", { patch: [0], paint: "rose", move: "swing", at: [12, 22] }],
  games: ["gamepad-2", { patch: [4], paint: "pistachio", move: "swing", at: [12, 12] }],
  outdoor: ["trees", { patch: [0], paint: "pistachio", move: "swing", at: [12, 22] }],
  boat: ["sailboat", { patch: [2], paint: "pool", move: "swing", at: [12, 20] }],
  festival: ["tent", { patch: "M12 6.429 20.500 21h-17z", paint: "rose", move: "light" }],
  afterparty: ["moon-star", { patch: [2], paint: "lilac", move: "light", parts: [0, 1] }],

  // What's there
  dj: ["headphones", { patch: "M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM21 14h-3a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2z", paint: "lilac", move: "knock" }],
  food: ["pizza", { patch: [4], paint: "honey", move: "swing", at: [21, 21] }],
  drinks: ["cup-soda", { patch: "M6 8h12l-1.700 12.280A2 2 0 0 1 14.290 22H9.750a2 2 0 0 1-2-1.720z", paint: "rose", move: "swing", at: [12, 22] }],
  bottle: ["bottle-wine", { patch: [0], paint: "pistachio", move: "swing", at: [12, 22] }],
  dice: ["dice-5", { patch: [0], paint: "coral", move: "turn", at: [12, 12], by: 90 }],
  smoking: ["cigarette", { patch: [0], paint: "honey", move: "light", parts: [1, 3] }],
  parking: ["square-parking", { patch: [0], paint: "pool", move: "knock" }],
  mic: ["mic-vocal", { patch: [2], paint: "coral", move: "swing", at: [4, 20] }],
  hottub: ["bath", { patch: "M4 12h16v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z", paint: "pool", move: "knock" }],
  garden: ["leaf", { patch: [0], paint: "pistachio", move: "swing", at: [2, 21] }],
  view: ["sunset", { patch: "M16 18a4 4 0 0 0-8 0z", paint: "coral", move: "travel", parts: [0, 6], by: [0, 2] }],
  speaker: ["speaker", { patch: [0], paint: "lilac", move: "knock", parts: [2, 3], at: [12, 14] }],

  // Music
  music: ["music-2", { patch: [0], paint: "pistachio", move: "swing", at: [12, 2] }],
  piano: ["piano", { patch: [0], paint: "lilac", move: "knock" }],
  beat: ["audio-lines", { move: "knock" }],
  drum: ["drum", { patch: [6], paint: "coral", move: "swing", parts: [0, 1], at: [12, 9] }],
  guitar: ["guitar", { patch: [3], paint: "honey", move: "swing", at: [8, 16] }],
  flower: ["flower-2", { patch: "M18 8a6 6 0 1 1-12 0 6 6 0 0 1 12 0z", paint: "rose", move: "swing", at: [12, 22] }],
  greek: ["landmark", { patch: [1], paint: "pool", move: "knock" }],
  mixed: ["sliders-vertical", { move: "travel", parts: [0, 3, 6], by: [0, 3] }],

  // Games for the live party
  cards: ["spade", { patch: [0], paint: "rose", move: "knock" }],
  hot: ["bomb", { patch: [0], paint: "coral", move: "swing", at: [11, 13] }],
  vote: ["vote", { patch: [1], paint: "pool", move: "draw", parts: [0] }],
  split: ["split", { move: "travel", by: [0, -2] }],
  timer: ["timer", { patch: [2], paint: "honey", move: "swing", at: [12, 14] }],
  water: ["droplet", { patch: [0], paint: "pool", move: "travel", by: [0, 2] }],
  trophy: ["trophy", { patch: [5], paint: "honey", move: "knock" }],
  sparkle: ["sparkles", { patch: [0], paint: "lilac", move: "light" }],
  mask: ["drama", { patch: [], paint: "rose", move: "swing" }],
  help: ["circle-question-mark", { patch: [0], paint: "pool", move: "knock" }],
};

/** Any SVG shape as a path, so the app needs only one kind. */
function toPath([tag, a]) {
  const n = (v) => Number(v ?? 0);
  if (tag === "path") {
    // Shapes are joined, where a small "m" would count from the shape before.
    const m = /^m\s*(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)\s*(.*)$/s.exec(a.d);
    return m ? `M${m[1]} ${m[2]}${/^[-.\d]/.test(m[3]) ? "l" : ""}${m[3]}` : a.d;
  }
  if (tag === "line") return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
  if (tag === "polyline") return `M${a.points.trim().split(/\s+/).join(" ")}`;
  if (tag === "circle" || tag === "ellipse") {
    const rx = n(a.r ?? a.rx), ry = n(a.r ?? a.ry), cx = n(a.cx), cy = n(a.cy);
    return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
  }
  if (tag === "rect") {
    const r = n(a.rx), w = n(a.width), h = n(a.height);
    return `M${n(a.x) + r} ${n(a.y)}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  }
  throw new Error(`no path for <${tag}>`);
}

function shapesOf(name, source) {
  if (typeof source !== "string") return source.map(toPath);
  const file = path.join(lucide, `${source}.mjs`);
  if (!fs.existsSync(file)) throw new Error(`${name}: Lucide has no "${source}"`);
  const found = /createLucideIcon\("[^"]+", (\[[\s\S]*?\])\);/.exec(fs.readFileSync(file, "utf8"));
  if (!found) throw new Error(`${name}: "${source}" is another name for an icon, use the real one`);
  // Lucide's own data, from the installed package.
  return new Function(`return ${found[1]}`)().map(toPath);
}

const out = {};
for (const [name, [source, { patch, paint, move, parts, at, by }]] of Object.entries(ICONS)) {
  const shapes = shapesOf(name, source);
  const pick = (i) => {
    if (!shapes[i]) throw new Error(`${name}: there is no shape ${i}`);
    return shapes[i];
  };
  const moving = parts ?? shapes.map((_, i) => i);
  out[name] = {
    ...(patch && { patch: typeof patch === "string" ? patch : patch.map(pick).join(""), paint }),
    still: shapes.filter((_, i) => !moving.includes(i)).join("") || undefined,
    moving: moving.map(pick).join(""),
    move,
    ...(at && { at }),
    ...(by && { by }),
  };
}

const text = `// Written by scripts/make-icons.cjs. Change it there, then run \`npm run icons\`.
// Lines from Lucide, ISC License, Copyright (c) Lucide Icons and Contributors.
import type { PaintName } from "@/theme/palette";

export type Move = "swing" | "turn" | "knock" | "light" | "travel" | "draw";

export interface Glyph {
  /** Filled with paint, a little off the line. */
  patch?: string;
  paint?: PaintName;
  /** Lines that stay where they are. */
  still?: string;
  moving: string;
  move: Move;
  /** The hinge, on the 24 x 24 grid. The middle if left out. */
  at?: readonly [number, number];
  /** Degrees to turn, or how far to travel. */
  by?: number | readonly [number, number];
}

const glyphs = ${JSON.stringify(out, null, 2).replace(/"([a-zA-Z]+)":/g, "$1:")} as const satisfies Record<string, Glyph>;

export type IconName = keyof typeof glyphs;
export const GLYPHS: Record<IconName, Glyph> = glyphs;
export const ICON_NAMES = Object.keys(glyphs) as IconName[];
`;
fs.writeFileSync(path.join(root, "src/components/icons/glyphs.ts"), text);
console.log(`${Object.keys(out).length} icons`);
