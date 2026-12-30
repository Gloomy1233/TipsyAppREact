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
  danger: color("danger"),
  "danger-soft": color("danger-wash"),
};
const marks = { ...each((h) => ({ [h]: color(`${h}-mark`) })), danger: color("danger") };

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        app: color("app"),
        surface: color("surface"),
        elevated: color("elevated"),
        sunken: color("sunken"),
        line: { DEFAULT: "var(--line)", strong: "var(--line-strong)" },
        ink: {
          DEFAULT: color("ink"),
          dim: color("ink-dim"),
          faint: color("ink-faint"),
          inverse: color("ink-inverse"),
        },
        "on-paint": color("on-paint"),
        "on-stage": { DEFAULT: color("on-stage"), dim: color("on-stage-dim") },
        "on-danger": color("on-danger"),
      },
      backgroundColor: { ...fills, "on-paint": color("on-paint") },
      textColor: marks,
      borderColor: marks,
      fontFamily: {
        display: ["SofiaSansExtraCondensed_800ExtraBold"],
        sans: ["Commissioner_400Regular"],
        "sans-medium": ["Commissioner_500Medium"],
        "sans-semibold": ["Commissioner_600SemiBold"],
      },
      // Three corners: a sill, a room, a door. `xs` and `inner` are what is left of `sm` and `lg` inside a rim of 2 or 4.
      borderRadius: { xs: "8px", inner: "14px", sm: "10px", md: "18px", lg: "18px", xl: "36px", "2xl": "36px" },
    },
  },
  plugins: [],
};
