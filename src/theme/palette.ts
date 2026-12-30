import { vars } from "nativewind";

/**
 * Every color of the app. The only file with color values.
 *
 * The app comes in two looks, and each has a day and a night:
 * - **pastel**: painted doors. Soft, matt, lit from outside.
 * - **neon**: signs over the same doors. Crisp, dark, lit from inside, so what
 *   matters glows.
 *
 * One idea in both: **the paint stays, the light changes.** A look's six paints
 * are the same by day and by night, and so is the ink written on them. Only the
 * walls and the ink on the walls turn. The names are the same in both looks too,
 * and stand for the same job: `coral` is the way in, painted coral or lit pink.
 *
 * A color has up to four uses, and mixing them up is what makes text
 * unreadable:
 * - fill (`bg-brand`): the paint itself. Text on it is always `text-on-paint`.
 * - mark (`text-brand`, `border-brand`, `palette.brand`): that hue as text or
 *   as an icon on a wall. Dark by day, the paint itself by night.
 * - wash (`bg-brand-soft`): a wall tinted with it. Text on it is ink or its mark.
 * - stage (`bg-lilac-stage`): what a party's photo melts into. The paint by day,
 *   its wash by night. Text on it is `text-on-stage`.
 *
 * `tests/unit/contrast.test.ts` measures all of this.
 */

export type ThemeName = "light" | "dark";
export type LookName = "pastel" | "neon";
export type PaintName = "lilac" | "honey" | "coral" | "pistachio" | "pool" | "rose";
export const PAINT_NAMES: PaintName[] = ["lilac", "honey", "coral", "pistachio", "pool", "rose"];

type Paints = Record<PaintName, string>;

/** Paint on wood. */
const pastel: Paints = {
  lilac: "#EDCEFF",
  honey: "#E8BD7C",
  coral: "#E8827C",
  pistachio: "#BCD79A",
  pool: "#A3D3E6",
  rose: "#F6B4CB",
};
/**
 * Gas in a tube, at full power. Its own colors, not pastel made brighter: a name
 * is a job here, not a hue. So `lilac`, what is chosen, is electric cyan;
 * `coral`, the way in, hot pink; `honey` acid yellow; `pistachio` laser green;
 * `pool` electric blue; `rose` ultraviolet.
 */
const neon: Paints = {
  lilac: "#00E5FF",
  honey: "#F5FF00",
  coral: "#FF1F84",
  pistachio: "#2BFF2B",
  pool: "#2E7DFF",
  rose: "#D93DFF",
};

/** Ink on any paint of a look, day and night. */
const inks: Record<LookName, string> = { pastel: "#2B1430", neon: "#03040D" };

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
  /** Hairlines, as "r g b". */
  lineRgb: string;
  lineAlpha: number;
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

const pastelDay: Walls = {
  app: "#FBF5FE",
  surface: "#FFFFFF",
  elevated: "#FFFFFF",
  sunken: "#F3E6FA",
  ink: "#2B1430",
  inkDim: "#634A6B",
  inkFaint: "#78607F",
  lineRgb: "43 20 48",
  lineAlpha: 0.12,
  lineStrongAlpha: 0.26,
  mark: {
    lilac: "#7A3C9C",
    honey: "#805010",
    coral: "#A83A36",
    pistachio: "#46691F",
    pool: "#1F6580",
    rose: "#A23765",
  },
  wash: {
    lilac: "#F6E6FF",
    honey: "#FBEBD0",
    coral: "#FCDEDB",
    pistachio: "#E6F1D6",
    pool: "#DCEFF7",
    rose: "#FDE3EC",
  },
  danger: "#AD1738",
  dangerWash: "#FDE2E6",
  onDanger: "#FFFFFF",
  scrim: "rgba(43,20,48,0.52)",
  shadow: "#2B1430",
  shadowOpacity: 0.16,
  map: {
    ground: "#F6ECFB",
    building: "#EBDCF3",
    road: "#FFFFFF",
    lane: "#FDF9FF",
    park: "#DDEBCB",
    water: "#BFE0ED",
    label: "#634A6B",
    waterLabel: "#1F6580",
    shade: "rgba(0,0,0,0.28)",
  },
};

const pastelNight: Walls = {
  app: "#1E1026",
  surface: "#2A1834",
  elevated: "#372243",
  sunken: "#150A1B",
  ink: "#FBF1FF",
  inkDim: "#CDB8D6",
  inkFaint: "#A992B3",
  lineRgb: "251 241 255",
  lineAlpha: 0.12,
  lineStrongAlpha: 0.28,
  // Lit windows: at night the paint itself is what glows.
  mark: pastel,
  wash: {
    lilac: "#442A55",
    honey: "#4A3522",
    coral: "#502833",
    pistachio: "#33402F",
    pool: "#273F50",
    rose: "#4E2A43",
  },
  danger: "#FF9AA8",
  dangerWash: "#4F2131",
  onDanger: inks.pastel,
  scrim: "rgba(13,5,18,0.7)",
  shadow: "#000000",
  shadowOpacity: 0.5,
  map: {
    ground: "#1E1026",
    building: "#2C1A37",
    road: "#553A66",
    lane: "#3B2548",
    park: "#26322A",
    water: "#1D3B4D",
    label: "#CDB8D6",
    waterLabel: "#A3D3E6",
    shade: "rgba(0,0,0,0.28)",
  },
};

/** Neon signs switched on in daylight: cold white, black lines, full color. */
const neonDay: Walls = {
  app: "#F3F7FF",
  surface: "#FFFFFF",
  elevated: "#FFFFFF",
  sunken: "#DFE9FF",
  ink: "#03040D",
  inkDim: "#36405F",
  inkFaint: "#525D80",
  lineRgb: "3 4 13",
  lineAlpha: 0.2,
  lineStrongAlpha: 0.62,
  mark: {
    lilac: "#00667A",
    honey: "#636000",
    coral: "#C20054",
    pistachio: "#077307",
    pool: "#0A47E0",
    rose: "#9400BD",
  },
  wash: {
    lilac: "#C2F8FF",
    honey: "#FAFFA8",
    coral: "#FFD6E8",
    pistachio: "#CBFFCB",
    pool: "#D4E3FF",
    rose: "#F6D9FF",
  },
  danger: "#BD0A00",
  dangerWash: "#FFDFDB",
  onDanger: "#FFFFFF",
  scrim: "rgba(3,4,13,0.6)",
  shadow: "#03040D",
  shadowOpacity: 0.22,
  map: {
    ground: "#E9F0FF",
    building: "#CFDDFF",
    road: "#FFFFFF",
    lane: "#F6F9FF",
    park: "#BDFFC4",
    water: "#9BE9FF",
    label: "#36405F",
    waterLabel: "#004A66",
    shade: "rgba(0,0,0,0.34)",
  },
};

/** The street after midnight, lit by nothing but the signs. */
const neonNight: Walls = {
  app: "#03040D",
  surface: "#090D21",
  elevated: "#0F1633",
  sunken: "#010207",
  ink: "#FFFFFF",
  inkDim: "#B4C3EB",
  inkFaint: "#8494C4",
  lineRgb: "56 118 255",
  lineAlpha: 0.38,
  lineStrongAlpha: 0.72,
  // The paint itself wherever it can be read. Three tubes are a little brighter
  // as text, never paler: pale is what made neon look like pastel.
  mark: {
    ...neon,
    coral: "#FF4F9F",
    pool: "#5296FF",
    rose: "#E26BFF",
  },
  wash: {
    lilac: "#003340",
    honey: "#232500",
    coral: "#4A0026",
    pistachio: "#04330A",
    pool: "#071E5C",
    rose: "#380450",
  },
  danger: "#FF6A5C",
  dangerWash: "#470A05",
  onDanger: inks.neon,
  scrim: "rgba(1,2,7,0.8)",
  shadow: "#000000",
  shadowOpacity: 0.7,
  map: {
    ground: "#050817",
    building: "#0C1433",
    road: "#1A38A3",
    lane: "#101F57",
    park: "#04330F",
    water: "#00384D",
    label: "#B4C3EB",
    waterLabel: "#00E5FF",
    shade: "rgba(0,0,0,0.45)",
  },
};

/** "#EDCEFF" at some strength, for gradients, glows and native parts. Classes write `/50`. */
export const alpha = (hex: string, strength: number) =>
  `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",")},${strength})`;

const build = (look: LookName, name: ThemeName, paint: Paints, w: Walls) => {
  const isDark = name === "dark";
  const onPaint = inks[look];
  return {
    ...w,
    look,
    name,
    isDark,
    line: `rgba(${w.lineRgb.replaceAll(" ", ",")},${w.lineAlpha})`,
    lineStrong: `rgba(${w.lineRgb.replaceAll(" ", ",")},${w.lineStrongAlpha})`,
    paint,
    onPaint,
    /** On a photo, always over a dark scrim. */
    onPhoto: "#FFFFFF",
    /** What a party's photo melts into, and the words on it. */
    stage: isDark ? w.wash : paint,
    onStage: isDark ? w.ink : onPaint,
    onStageDim: isDark ? w.inkDim : onPaint,
    /** How far light reaches past what is lit, from 0 to 1. Paint doesn't glow. */
    glow: look === "neon" ? (isDark ? 1 : 0.6) : 0,
    // Marks by what they mean, for icons and native parts that take no class.
    brand: w.mark[roles.brand],
    action: w.mark[roles.action],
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
};

/** "#EDCEFF" as "237 206 255", which lets a class add transparency. */
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");

const buildVars = (p: Palette) => {
  const v: Record<string, string> = {
    "--app": rgb(p.app),
    "--surface": rgb(p.surface),
    "--elevated": rgb(p.elevated),
    "--sunken": rgb(p.sunken),
    "--ink": rgb(p.ink),
    "--ink-dim": rgb(p.inkDim),
    "--ink-faint": rgb(p.inkFaint),
    "--ink-inverse": rgb(p.app),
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
  return vars(v);
};

type Vars = ReturnType<typeof vars>;
export const themeVars: Record<LookName, Record<ThemeName, Vars>> = {
  pastel: { light: buildVars(palettes.pastel.light), dark: buildVars(palettes.pastel.dark) },
  neon: { light: buildVars(palettes.neon.light), dark: buildVars(palettes.neon.dark) },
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
