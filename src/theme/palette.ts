import { vars } from "nativewind";

/**
 * Every color of the app, for day and night. The only file with color values.
 *
 * One idea: **the paint stays, the light changes.** Six pastel paints are the
 * same in both themes, and so is the ink written on them. Only the walls and
 * the ink on the walls turn from day to night.
 *
 * A color has up to three uses, and mixing them up is what makes text
 * unreadable:
 * - fill (`bg-brand`): the paint itself. Text on it is always `text-on-paint`.
 * - mark (`text-brand`, `border-brand`, `palette.brand`): that hue as text or
 *   as an icon on a wall. Dark by day, the paint itself by night.
 * - wash (`bg-brand-soft`): a wall tinted with it. Text on it is ink or its mark.
 *
 * `tests/unit/contrast.test.ts` measures all of this.
 */

export type ThemeName = "light" | "dark";
export type PaintName = "lilac" | "honey" | "coral" | "pistachio" | "pool" | "rose";

/** The same by day and by night. */
export const paints: Record<PaintName, string> = {
  lilac: "#EDCEFF",
  honey: "#E8BD7C",
  coral: "#E8827C",
  pistachio: "#BCD79A",
  pool: "#A3D3E6",
  rose: "#F6B4CB",
};

/** Ink on any paint, day and night. */
export const onPaint = "#2B1430";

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
  mark: Record<PaintName, string>;
  /** Walls tinted with the six paints. */
  wash: Record<PaintName, string>;
  danger: string;
  dangerWash: string;
  onDanger: string;
  scrim: string;
  shadow: string;
  shadowOpacity: number;
  /** The streets. The doors standing on them keep their paint. */
  map: Record<"ground" | "building" | "road" | "lane" | "park" | "water" | "label" | "waterLabel" | "shade", string>;
}

const day: Walls = {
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

const night: Walls = {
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
  mark: paints,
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
  onDanger: onPaint,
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

const build = (name: ThemeName, w: Walls) => ({
  ...w,
  name,
  isDark: name === "dark",
  line: `rgba(${w.lineRgb.replaceAll(" ", ",")},${w.lineAlpha})`,
  lineStrong: `rgba(${w.lineRgb.replaceAll(" ", ",")},${w.lineStrongAlpha})`,
  paint: paints,
  onPaint,
  /** On a photo, always over a dark scrim. */
  onPhoto: "#FFFFFF",
  // Marks by what they mean, for icons and native parts that take no class.
  brand: w.mark[roles.brand],
  action: w.mark[roles.action],
  accent: w.mark[roles.accent],
  success: w.mark[roles.success],
  warning: w.mark[roles.warning],
  info: w.mark[roles.info],
  live: w.mark[roles.live],
});

export type Palette = ReturnType<typeof build>;

export const lightPalette = build("light", day);
export const darkPalette = build("dark", night);

export const palettes: Record<ThemeName, Palette> = { light: lightPalette, dark: darkPalette };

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
    "--danger": rgb(p.danger),
    "--danger-wash": rgb(p.dangerWash),
    "--on-danger": rgb(p.onDanger),
  };
  for (const name of Object.keys(paints) as PaintName[]) {
    v[`--${name}`] = rgb(p.paint[name]);
    v[`--${name}-mark`] = rgb(p.mark[name]);
    v[`--${name}-wash`] = rgb(p.wash[name]);
  }
  for (const role of Object.keys(roles) as Role[]) {
    v[`--${role}`] = v[`--${roles[role]}`];
    v[`--${role}-mark`] = v[`--${roles[role]}-mark`];
    v[`--${role}-wash`] = v[`--${roles[role]}-wash`];
  }
  return vars(v);
};

export const themeVars: Record<ThemeName, ReturnType<typeof vars>> = {
  light: buildVars(lightPalette),
  dark: buildVars(darkPalette),
};

/** Whole class names, because Tailwind only finds those. */
export const paintClass: Record<PaintName, { fill: string; wash: string; mark: string }> = {
  lilac: { fill: "bg-lilac", wash: "bg-lilac-soft", mark: "text-lilac" },
  honey: { fill: "bg-honey", wash: "bg-honey-soft", mark: "text-honey" },
  coral: { fill: "bg-coral", wash: "bg-coral-soft", mark: "text-coral" },
  pistachio: { fill: "bg-pistachio", wash: "bg-pistachio-soft", mark: "text-pistachio" },
  pool: { fill: "bg-pool", wash: "bg-pool-soft", mark: "text-pool" },
  rose: { fill: "bg-rose", wash: "bg-rose-soft", mark: "text-rose" },
};

/** What goes between a photo and the white words on it. The only gradients in the app. */
export const photoShade = {
  none: "rgba(0,0,0,0)",
  half: "rgba(0,0,0,0.55)",
  deep: "rgba(0,0,0,0.75)",
} as const;
