/**
 * Names for what `src/theme/palette.ts` holds. No values here: change a color
 * there, and both looks, both themes, the classes and the map follow.
 *
 * `bg-brand` is the paint, `text-brand` and `border-brand` the same hue made
 * readable on a wall, `bg-brand-soft` a wall tinted with it. So a class can't
 * put pastel text on a pale wall.
 */
const color = (name) => `rgb(var(--${name}) / <alpha-value>)`;

const HUES = [
  "lilac", "honey", "coral", "pistachio", "pool", "rose", // paints
  "brand", "action", "live", "warning", "success", "info", "accent", // what they mean
];
const each = (entries) => Object.assign({}, ...HUES.map(entries));

const PAINTS = HUES.slice(0, 6);
const fills = {
  // What a party's photo melts into.
  ...Object.assign({}, ...PAINTS.map((h) => ({ [`${h}-stage`]: color(`${h}-stage`) }))),
  ...each((h) => ({ [h]: color(h), [`${h}-soft`]: color(`${h}-wash`) })),
  // For what shows how far something is: a line has to be seen, a fill only read.
  "brand-mark": color("brand-mark"),
  danger: color("danger"),
  "danger-soft": color("danger-wash"),
};
const marks = { ...each((h) => ({ [h]: color(`${h}-mark`) })), danger: color("danger") };

/** @type {import('tailwindcss').Config} */
module.exports = {
  // The theme sets itself, also on web, where "media" would refuse that.
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        app: color("app"),
        surface: color("surface"),
        elevated: color("elevated"),
        sunken: color("sunken"),
        edge: "var(--edge)", // around cards
        line: { DEFAULT: "var(--line)", strong: "var(--line-strong)" },
        ink: {
          DEFAULT: color("ink"),
          dim: color("ink-dim"),
          faint: color("ink-faint"),
          inverse: color("ink-inverse"),
        },
        "on-paint": color("on-paint"),
        "on-action": color("on-action"),
        "on-stage": { DEFAULT: color("on-stage"), dim: color("on-stage-dim") },
        "on-danger": color("on-danger"),
      },
      backgroundColor: { ...fills, "on-paint": color("on-paint") },
      textColor: marks,
      borderColor: marks,
      // Outside every theme (the last error screen) there are no variables, hence the second name.
      fontFamily: {
        display: ["var(--font-display, SofiaSansExtraCondensed_800ExtraBold)"],
        sans: ["var(--font-sans, Commissioner_400Regular)"],
        "sans-medium": ["var(--font-sans-medium, Commissioner_500Medium)"],
        "sans-semibold": ["var(--font-sans-semibold, Commissioner_600SemiBold)"],
      },
      // By what they are for, each look has its own size. `inner` is what is left of a field inside a rim of 4.
      borderRadius: {
        xs: "var(--r-xs)", sm: "var(--r-sm)", inner: "var(--r-inner)", md: "var(--r-lg)", lg: "var(--r-lg)",
        xl: "var(--r-xl)", "2xl": "var(--r-xl)", pill: "var(--r-pill)", field: "var(--r-field)", chip: "var(--r-chip)",
      },
    },
  },
  plugins: [],
};
