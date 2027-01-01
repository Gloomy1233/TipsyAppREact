import { Platform } from "react-native";
import { vars } from "nativewind";

/**
 * Every color of the app. The only file with color values.
 *
 * The app comes in three looks, and each has a day and a night:
 * - **pastel**: soft paint on white cards.
 * - **neon**: signs over a dark street, so what matters glows.
 * - **material**: Google's Material Design 3, by the book. Its own components,
 *   icons and type too: whatever asks `useMaterial()`.
 *
 * In pastel and neon **the paint stays, the light changes**: the six paints and
 * the ink on them are the same by day and by night, only the walls turn.
 * Material has its own rule, tonal containers that turn with the light. The
 * names stand for the same job in all three: `coral` is the way in.
 *
 * A color has up to four uses, and mixing them up is what makes text
 * unreadable:
 * - fill (`bg-brand`): the paint itself. Text on it is always `text-on-paint`.
 * - mark (`text-brand`, `border-brand`, `palette.brand`): that hue as text or
 *   as an icon on a wall. Dark by day, the paint itself by night.
 * - wash (`bg-brand-soft`): a wall tinted with it. Text on it is ink or its mark.
 * - stage (`bg-lilac-stage`): a wall in a party's own color. Text on it is `text-on-stage`.
 *
 * `tests/unit/contrast.test.ts` measures all of this.
 */

export type ThemeName = "light" | "dark";
export type LookName = "pastel" | "neon" | "material";
export const LOOK_NAMES: LookName[] = ["pastel", "neon", "material"];
export type PaintName = "lilac" | "honey" | "coral" | "pistachio" | "pool" | "rose";
export const PAINT_NAMES: PaintName[] = ["lilac", "honey", "coral", "pistachio", "pool", "rose"];

type Paints = Record<PaintName, string>;

/** Paint that is clean rather than sweet: close in lightness, so no card shouts over the next. */
const pastel: Paints = {
  lilac: "#D8CAFF",
  honey: "#FFD88C",
  coral: "#FF9C8C",
  pistachio: "#BCE5B7",
  pool: "#ABDBF7",
  rose: "#FFC0D2",
};
/**
 * Light in a tube. One family, pink to violet to cyan, with amber and mint kept
 * for what they say (on now, you're in). A name is a job here, not a hue.
 */
const neon: Paints = {
  lilac: "#A78BFF",
  honey: "#FFC247",
  coral: "#FF4D8D",
  pistachio: "#3DEBA0",
  pool: "#3FD8FF",
  rose: "#F07BFF",
};

/**
 * Material 3 tonal palettes, from Google's own color tool (HCT). Light uses tone
 * 90 as the container and 40 as the mark, dark 30 and 80. Seed: #4758A9.
 */
const tones: Record<PaintName, Record<95 | 90 | 80 | 40 | 30 | 20, string>> = {
  lilac: { 95: "#F5EEFF", 90: "#E8DDFF", 80: "#CEBDFF", 40: "#65529D", 30: "#4D3A83", 20: "#36226B" },
  honey: { 95: "#FFEEDB", 90: "#FFDDAF", 80: "#FFBA42", 40: "#805600", 30: "#614000", 20: "#432C00" },
  coral: { 95: "#FFEDE9", 90: "#FFDAD3", 80: "#FFB4A5", 40: "#9E412F", 30: "#7F2A1B", 20: "#601407" },
  pistachio: { 95: "#C4FFCB", 90: "#A6F4B3", 80: "#8BD899", 40: "#1F6C39", 30: "#005225", 20: "#003917" },
  pool: { 95: "#E1F4FF", 90: "#BFE9FF", 80: "#86D0F3", 40: "#006685", 30: "#004D65", 20: "#003547" },
  rose: { 95: "#FFECF1", 90: "#FFD9E5", 80: "#FFB0CE", 40: "#954267", 30: "#782B4F", 20: "#5B1338" },
};
const toned = (tone: keyof (typeof tones)["lilac"]) =>
  Object.fromEntries(PAINT_NAMES.map((n) => [n, tones[n][tone]])) as Paints;

/** Ink on any paint of a look, day and night. Material's turns, see its walls. */
const inks = { pastel: "#1E1926", neon: "#0B0B12" };

/** What a paint means when it isn't the color of a party. */
export const roles = {
  /** Chosen, and mine. */
  brand: "lilac",
  /** The one way in, and what waits for you: the main button of a screen, counts. */
  action: "coral",
  /** The lights are on: live, starting soon. */
  live: "honey",
  warning: "honey",
  /** You're in, open, done. */
  success: "pistachio",
  info: "pool",
  accent: "rose",
} as const satisfies Record<string, PaintName>;

type Role = keyof typeof roles;

interface Walls {
  /** Behind everything. */
  app: string;
  /** Cards, rows, fields. */
  surface: string;
  /** What floats: sheets, dialogs, messages. */
  elevated: string;
  /** Pressed into the wall: tracks, wells. */
  sunken: string;
  ink: string;
  inkDim: string;
  /** Hints and icons at rest. Never on a wash. */
  inkFaint: string;
  /** Around cards. None where a card stands out by its own color. */
  edge: string;
  /** Hairlines, as "r g b". */
  lineRgb: string;
  lineAlpha: number;
  /** Of the strong ones, if it is another color and not just more of it. */
  lineStrongRgb?: string;
  lineStrongAlpha: number;
  /** The six hues as text or icons. */
  mark: Paints;
  /** Walls tinted with the six paints. */
  wash: Paints;
  danger: string;
  dangerWash: string;
  onDanger: string;
  scrim: string;
  shadow: string;
  shadowOpacity: number;
  /** The streets. The doors standing on them keep their paint. */
  map: Record<"ground" | "building" | "road" | "lane" | "park" | "water" | "label" | "waterLabel" | "shade", string>;
}

const NONE = "rgba(0,0,0,0)";

/** White cards on a cool, almost white wall. The paint is in the details. */
const pastelDay: Walls = {
  app: "#F7F5FA",
  surface: "#FFFFFF",
  elevated: "#FFFFFF",
  sunken: "#ECE8F1",
  ink: inks.pastel,
  inkDim: "#575062",
  inkFaint: "#696274",
  edge: "rgba(30,25,38,0.07)",
  lineRgb: "30 25 38",
  lineAlpha: 0.1,
  lineStrongAlpha: 0.22,
  mark: {
    lilac: "#6743B5",
    honey: "#7D5200",
    coral: "#B23528",
    pistachio: "#2D6833",
    pool: "#1A6085",
    rose: "#A52F67",
  },
  wash: {
    lilac: "#EFEAFF",
    honey: "#FFF1D6",
    coral: "#FFE9E5",
    pistachio: "#E5F5E2",
    pool: "#E2F2FC",
    rose: "#FFEAF0",
  },
  danger: "#B3152F",
  dangerWash: "#FFE4E6",
  onDanger: "#FFFFFF",
  scrim: "rgba(30,25,38,0.5)",
  shadow: inks.pastel,
  shadowOpacity: 0.12,
  map: {
    ground: "#F3F1F6",
    building: "#E8E4EE",
    road: "#FFFFFF",
    lane: "#FBFAFD",
    park: "#D8EBD3",
    water: "#BFE2F5",
    label: "#575062",
    waterLabel: "#1A6085",
    shade: "rgba(0,0,0,0.24)",
  },
};

/** Charcoal with a breath of violet, and cards one step lighter. */
const pastelNight: Walls = {
  app: "#15131A",
  surface: "#211E28",
  elevated: "#2A2633",
  sunken: "#0F0D13",
  ink: "#F4F1F8",
  inkDim: "#C3BCCD",
  inkFaint: "#9F97AB",
  edge: "rgba(244,241,248,0.06)",
  lineRgb: "244 241 248",
  lineAlpha: 0.1,
  lineStrongAlpha: 0.24,
  // Lit windows: at night the paint itself is what shines.
  mark: pastel,
  wash: {
    lilac: "#352D52",
    honey: "#40321B",
    coral: "#4A2A27",
    pistachio: "#253A27",
    pool: "#1E3747",
    rose: "#472838",
  },
  danger: "#FF9AA8",
  dangerWash: "#4A1F2B",
  onDanger: inks.pastel,
  scrim: "rgba(8,6,11,0.68)",
  shadow: "#000000",
  shadowOpacity: 0.45,
  map: {
    ground: "#1A1820",
    building: "#25222D",
    road: "#413C4C",
    lane: "#2E2A37",
    park: "#22301F",
    water: "#1B3342",
    label: "#C3BCCD",
    waterLabel: "#ABDBF7",
    shade: "rgba(0,0,0,0.28)",
  },
};

/** The same signs by day: a white room, black type, color where it counts. */
const neonDay: Walls = {
  app: "#F6F6FA",
  surface: "#FFFFFF",
  elevated: "#FFFFFF",
  sunken: "#E9E9F1",
  ink: inks.neon,
  inkDim: "#484858",
  inkFaint: "#61616F",
  edge: "rgba(11,11,18,0.08)",
  lineRgb: "11 11 18",
  lineAlpha: 0.12,
  lineStrongAlpha: 0.3,
  mark: {
    lilac: "#5A34D4",
    honey: "#7A5000",
    coral: "#C2004E",
    pistachio: "#006B3C",
    pool: "#006184",
    rose: "#971CAB",
  },
  wash: {
    lilac: "#ECE6FF",
    honey: "#FFF0CC",
    coral: "#FFE3EC",
    pistachio: "#D6F9E8",
    pool: "#DAF5FF",
    rose: "#FBE5FF",
  },
  danger: "#BA1200",
  dangerWash: "#FFE2DD",
  onDanger: "#FFFFFF",
  scrim: "rgba(11,11,18,0.56)",
  shadow: inks.neon,
  shadowOpacity: 0.14,
  map: {
    ground: "#F0F0F6",
    building: "#E2E2EC",
    road: "#FFFFFF",
    lane: "#FAFAFD",
    park: "#CDEFDB",
    water: "#BDEBFB",
    label: "#484858",
    waterLabel: "#005674",
    shade: "rgba(0,0,0,0.28)",
  },
};

/** Black, not blue: the color belongs to the signs. */
const neonNight: Walls = {
  app: "#0A0A10",
  surface: "#15151E",
  elevated: "#1E1E2A",
  sunken: "#050508",
  ink: "#FFFFFF",
  inkDim: "#B9B9CA",
  inkFaint: "#8E8EA2",
  edge: "rgba(255,255,255,0.09)",
  lineRgb: "255 255 255",
  lineAlpha: 0.12,
  lineStrongAlpha: 0.26,
  // The tube itself, and pink a little brighter as text.
  mark: { ...neon, coral: "#FF6B9F" },
  wash: {
    lilac: "#241D47",
    honey: "#332608",
    coral: "#420F26",
    pistachio: "#0A3022",
    pool: "#08303D",
    rose: "#361140",
  },
  danger: "#FF7A6B",
  dangerWash: "#430F0A",
  onDanger: inks.neon,
  scrim: "rgba(3,3,6,0.76)",
  shadow: "#000000",
  shadowOpacity: 0.65,
  map: {
    ground: "#0E0E15",
    building: "#181823",
    road: "#36364A",
    lane: "#222230",
    park: "#0C2A1D",
    water: "#0A2733",
    label: "#B9B9CA",
    waterLabel: "#3FD8FF",
    shade: "rgba(0,0,0,0.45)",
  },
};

/** Material's surface roles in light: surface, surface container, container low, container highest. */
const materialDay: Walls = {
  app: "#FBF8FF",
  surface: "#EFEDF4",
  elevated: "#F5F2FA",
  sunken: "#E3E1E9",
  ink: "#1B1B21",
  inkDim: "#45464F",
  inkFaint: "#5B5C66",
  edge: NONE,
  lineRgb: "198 197 208",
  lineAlpha: 1,
  lineStrongRgb: "118 118 128",
  lineStrongAlpha: 1,
  mark: toned(40),
  wash: toned(95),
  danger: "#BA1A1A",
  dangerWash: "#FFDAD6",
  onDanger: "#FFFFFF",
  scrim: "rgba(0,0,0,0.32)",
  shadow: "#000000",
  shadowOpacity: 0.18,
  map: {
    ground: "#F5F2FA",
    building: "#E9E7EF",
    road: "#FFFFFF",
    lane: "#FBF8FF",
    park: "#CDEBD0",
    water: "#BFE9FF",
    label: "#45464F",
    waterLabel: "#006685",
    shade: "rgba(0,0,0,0.24)",
  },
};

const materialNight: Walls = {
  app: "#121318",
  surface: "#1F1F25",
  elevated: "#1B1B21",
  sunken: "#34343A",
  ink: "#E3E1E9",
  inkDim: "#C6C5D0",
  inkFaint: "#ABAAB6",
  edge: NONE,
  lineRgb: "69 70 79",
  lineAlpha: 1,
  lineStrongRgb: "144 144 154",
  lineStrongAlpha: 1,
  mark: toned(80),
  wash: toned(20),
  danger: "#FFB4AB",
  dangerWash: "#690005",
  onDanger: "#690005",
  scrim: "rgba(0,0,0,0.5)",
  shadow: "#000000",
  shadowOpacity: 0.4,
  map: {
    ground: "#17181D",
    building: "#1F1F25",
    road: "#3A3B44",
    lane: "#292A2F",
    park: "#14301D",
    water: "#0B2F3E",
    label: "#C6C5D0",
    waterLabel: "#86D0F3",
    shade: "rgba(0,0,0,0.3)",
  },
};

interface Job {
  fill: string;
  /** Ink on the fill. */
  on: string;
  mark: string;
  wash: string;
}
/**
 * Material keeps color roles and party colors apart: the main button is
 * `primary` and what is chosen is `secondary container`, whatever the party.
 */
const materialJobs: Record<ThemeName, Partial<Record<Role, Job>>> = {
  light: {
    brand: { fill: "#DFE1F9", on: "#1B1B21", mark: "#4758A9", wash: "#F0EFFF" },
    action: { fill: "#4758A9", on: "#FFFFFF", mark: "#4758A9", wash: "#DEE1FF" },
  },
  dark: {
    brand: { fill: "#434659", on: "#E3E1E9", mark: "#B9C3FF", wash: "#262C4D" },
    action: { fill: "#B9C3FF", on: "#142778", mark: "#B9C3FF", wash: "#2E4090" },
  },
};

/** "#EDCEFF" at some strength, for gradients, glows and native parts. Classes write `/50`. */
export const alpha = (hex: string, strength: number) =>
  `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",")},${strength})`;

const build = (look: LookName, name: ThemeName, paint: Paints, w: Walls) => {
  const isDark = name === "dark";
  const onPaint = look === "material" ? w.ink : inks[look];
  const job = (role: Role): Job => {
    const hue = roles[role];
    const own = look === "material" ? materialJobs[name][role] : undefined;
    return own ?? { fill: paint[hue], on: onPaint, mark: w.mark[hue], wash: w.wash[hue] };
  };
  return {
    ...w,
    look,
    name,
    isDark,
    line: `rgba(${w.lineRgb.replaceAll(" ", ",")},${w.lineAlpha})`,
    lineStrong: `rgba(${(w.lineStrongRgb ?? w.lineRgb).replaceAll(" ", ",")},${w.lineStrongAlpha})`,
    paint,
    onPaint,
    /** On a photo, always over a dark scrim. */
    onPhoto: "#FFFFFF",
    /** Playing cards are white with black and red, in every look. */
    card: { paper: "#FDFCFA", black: "#1B1B21", red: "#C4213C" },
    /** A wall in a party's own color, and the words on it. */
    stage: w.wash,
    onStage: w.ink,
    onStageDim: w.inkDim,
    /** How far light reaches past what is lit, from 0 to 1. Only neon glows, and hardly by day. */
    glow: look === "neon" ? (isDark ? 0.6 : 0.25) : 0,
    /** Under a white card on a light wall: just enough to lift it. At night a card is lighter instead. */
    lift:
      look !== "material" && !isDark
        ? { boxShadow: `0 1px 2px ${alpha(w.ink, 0.05)}, 0 6px 18px ${alpha(w.ink, 0.05)}` }
        : undefined,
    /** What each role looks like when it isn't just a party's color. */
    jobs: { brand: job("brand"), action: job("action") },
    // Marks by what they mean, for icons and native parts that take no class.
    brand: job("brand").mark,
    action: job("action").mark,
    accent: w.mark[roles.accent],
    success: w.mark[roles.success],
    warning: w.mark[roles.warning],
    info: w.mark[roles.info],
    live: w.mark[roles.live],
  };
};

export type Palette = ReturnType<typeof build>;

export const palettes: Record<LookName, Record<ThemeName, Palette>> = {
  pastel: {
    light: build("pastel", "light", pastel, pastelDay),
    dark: build("pastel", "dark", pastel, pastelNight),
  },
  neon: {
    light: build("neon", "light", neon, neonDay),
    dark: build("neon", "dark", neon, neonNight),
  },
  material: {
    light: build("material", "light", toned(90), materialDay),
    dark: build("material", "dark", toned(30), materialNight),
  },
};

/** "#EDCEFF" as "237 206 255", which lets a class add transparency. */
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");

/** Corners. Material has its own scale: 4, 8, 12, 28 and pills. */
const corners = (look: LookName) =>
  look === "material"
    ? { xs: 8, inner: 24, sm: 8, lg: 16, xl: 28, pill: 28, field: 4, chip: 8 }
    : { xs: 8, inner: 13, sm: 10, lg: 16, xl: 28, pill: 16, field: 14, chip: 22 };

const isIos = Platform.OS === "ios";
/** Posters are set in our own type. Material uses the phone's, which on Android is Roboto. */
const fonts = (look: LookName) =>
  look === "material"
    ? {
        display: isIos ? "System" : "sans-serif",
        sans: isIos ? "System" : "sans-serif",
        "sans-medium": isIos ? "HelveticaNeue-Medium" : "sans-serif-medium",
        "sans-semibold": isIos ? "HelveticaNeue-Medium" : "sans-serif-medium",
      }
    : {
        display: "SofiaSansExtraCondensed_800ExtraBold",
        sans: "Commissioner_400Regular",
        "sans-medium": "Commissioner_500Medium",
        "sans-semibold": "Commissioner_600SemiBold",
      };

const buildVars = (p: Palette) => {
  const v: Record<string, string | number> = {
    "--app": rgb(p.app),
    "--surface": rgb(p.surface),
    "--elevated": rgb(p.elevated),
    "--sunken": rgb(p.sunken),
    "--ink": rgb(p.ink),
    "--ink-dim": rgb(p.inkDim),
    "--ink-faint": rgb(p.inkFaint),
    "--ink-inverse": rgb(p.app),
    "--edge": p.edge,
    "--on-action": rgb(p.jobs.action.on),
    "--line": p.line,
    "--line-strong": p.lineStrong,
    "--on-paint": rgb(p.onPaint),
    "--on-stage": rgb(p.onStage),
    "--on-stage-dim": rgb(p.onStageDim),
    "--danger": rgb(p.danger),
    "--danger-wash": rgb(p.dangerWash),
    "--on-danger": rgb(p.onDanger),
  };
  for (const name of PAINT_NAMES) {
    v[`--${name}`] = rgb(p.paint[name]);
    v[`--${name}-mark`] = rgb(p.mark[name]);
    v[`--${name}-wash`] = rgb(p.wash[name]);
    v[`--${name}-stage`] = rgb(p.stage[name]);
  }
  for (const role of Object.keys(roles) as Role[]) {
    v[`--${role}`] = v[`--${roles[role]}`];
    v[`--${role}-mark`] = v[`--${roles[role]}-mark`];
    v[`--${role}-wash`] = v[`--${roles[role]}-wash`];
  }
  for (const role of ["brand", "action"] as const) {
    v[`--${role}`] = rgb(p.jobs[role].fill);
    v[`--${role}-mark`] = rgb(p.jobs[role].mark);
    v[`--${role}-wash`] = rgb(p.jobs[role].wash);
  }
  for (const [name, px] of Object.entries(corners(p.look))) v[`--r-${name}`] = px;
  for (const [name, font] of Object.entries(fonts(p.look))) v[`--font-${name}`] = font;
  return vars(v);
};

type Vars = ReturnType<typeof vars>;
export const themeVars: Record<LookName, Record<ThemeName, Vars>> = {
  pastel: { light: buildVars(palettes.pastel.light), dark: buildVars(palettes.pastel.dark) },
  neon: { light: buildVars(palettes.neon.light), dark: buildVars(palettes.neon.dark) },
  material: { light: buildVars(palettes.material.light), dark: buildVars(palettes.material.dark) },
};

/** Whole class names, because Tailwind only finds those. */
export const paintClass: Record<PaintName, Record<"fill" | "wash" | "mark" | "stage" | "edge", string>> = {
  lilac: {
    fill: "bg-lilac",
    wash: "bg-lilac-soft",
    mark: "text-lilac",
    stage: "bg-lilac-stage",
    edge: "border-lilac",
  },
  honey: {
    fill: "bg-honey",
    wash: "bg-honey-soft",
    mark: "text-honey",
    stage: "bg-honey-stage",
    edge: "border-honey",
  },
  coral: {
    fill: "bg-coral",
    wash: "bg-coral-soft",
    mark: "text-coral",
    stage: "bg-coral-stage",
    edge: "border-coral",
  },
  pistachio: {
    fill: "bg-pistachio",
    wash: "bg-pistachio-soft",
    mark: "text-pistachio",
    stage: "bg-pistachio-stage",
    edge: "border-pistachio",
  },
  pool: {
    fill: "bg-pool",
    wash: "bg-pool-soft",
    mark: "text-pool",
    stage: "bg-pool-stage",
    edge: "border-pool",
  },
  rose: {
    fill: "bg-rose",
    wash: "bg-rose-soft",
    mark: "text-rose",
    stage: "bg-rose-stage",
    edge: "border-rose",
  },
};

/** What goes between a photo and the white words on it, in stories and live mode. */
export const photoShade = {
  none: "rgba(0,0,0,0)",
  half: "rgba(0,0,0,0.55)",
  deep: "rgba(0,0,0,0.75)",
} as const;
