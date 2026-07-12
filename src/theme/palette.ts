import { vars } from "nativewind";

/**
 * Tipsy design tokens.
 *
 * Colors are stored as space-separated RGB triplets so Tailwind can apply
 * alpha via `rgb(var(--token) / <alpha-value>)`. The same values are exposed
 * as hex for imperative consumers (navigation, icons, gradients, maps).
 */

export type ThemeName = "light" | "dark";

export interface Palette {
  name: ThemeName;
  isDark: boolean;
  /** Root app background */
  app: string;
  /** Cards, sheets */
  surface: string;
  /** Raised cards, popovers */
  elevated: string;
  /** Inset backgrounds (inputs, wells) */
  sunken: string;
  /** Hairlines at ~9% alpha */
  line: string;
  lineStrong: string;
  ink: string;
  inkDim: string;
  inkFaint: string;
  inkInverse: string;
  brand: string;
  brandStrong: string;
  brandSoft: string;
  accent: string;
  accentSoft: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  live: string;
  /** Gradients used across the brand */
  gradientBrand: [string, string];
  gradientSunset: [string, string];
  gradientNight: [string, string];
  gradientGlass: [string, string];
  /** Overlay scrim */
  scrim: string;
  tabBar: string;
  shadow: string;
}

export const darkPalette: Palette = {
  name: "dark",
  isDark: true,
  app: "#0A0A14",
  surface: "#131320",
  elevated: "#1B1B2E",
  sunken: "#07070F",
  line: "rgba(235,235,255,0.09)",
  lineStrong: "rgba(235,235,255,0.18)",
  ink: "#F5F5FB",
  inkDim: "#A0A0BA",
  inkFaint: "#62627E",
  inkInverse: "#0C0C18",
  brand: "#8B5CF6",
  brandStrong: "#7C3AED",
  brandSoft: "rgba(139,92,246,0.14)",
  accent: "#F0479C",
  accentSoft: "rgba(240,71,156,0.14)",
  success: "#34D399",
  warning: "#FBBF24",
  danger: "#FB7185",
  info: "#38BDF8",
  live: "#FF3D71",
  gradientBrand: ["#8B5CF6", "#D946EF"],
  gradientSunset: ["#F0479C", "#F97316"],
  gradientNight: ["#12122A", "#0A0A14"],
  gradientGlass: ["rgba(139,92,246,0.22)", "rgba(240,71,156,0.10)"],
  scrim: "rgba(4,4,12,0.72)",
  tabBar: "rgba(15,15,26,0.94)",
  shadow: "#000000",
};

export const lightPalette: Palette = {
  name: "light",
  isDark: false,
  app: "#F6F5FB",
  surface: "#FFFFFF",
  elevated: "#FFFFFF",
  sunken: "#ECEAF5",
  line: "rgba(20,20,60,0.09)",
  lineStrong: "rgba(20,20,60,0.18)",
  ink: "#17172B",
  inkDim: "#5D5D78",
  inkFaint: "#9C9CB4",
  inkInverse: "#FFFFFF",
  brand: "#7C3AED",
  brandStrong: "#6D28D9",
  brandSoft: "rgba(124,58,237,0.12)",
  accent: "#DB2777",
  accentSoft: "rgba(219,39,119,0.12)",
  success: "#059669",
  warning: "#D97706",
  danger: "#E11D48",
  info: "#0284C7",
  live: "#E8114B",
  gradientBrand: ["#7C3AED", "#C026D3"],
  gradientSunset: ["#DB2777", "#EA580C"],
  gradientNight: ["#1E1B4B", "#0F0E24"],
  gradientGlass: ["rgba(124,58,237,0.14)", "rgba(219,39,119,0.06)"],
  scrim: "rgba(12,12,32,0.55)",
  tabBar: "rgba(255,255,255,0.96)",
  shadow: "#3E3080",
};

const hexToTriplet = (hex: string): string => {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
};

const buildVars = (p: Palette) =>
  vars({
    "--c-app": hexToTriplet(p.app),
    "--c-surface": hexToTriplet(p.surface),
    "--c-elevated": hexToTriplet(p.elevated),
    "--c-sunken": hexToTriplet(p.sunken),
    "--c-line": p.isDark ? "235 235 255" : "20 20 60",
    "--c-ink": hexToTriplet(p.ink),
    "--c-ink-dim": hexToTriplet(p.inkDim),
    "--c-ink-faint": hexToTriplet(p.inkFaint),
    "--c-ink-inverse": hexToTriplet(p.inkInverse),
    "--c-brand": hexToTriplet(p.brand),
    "--c-brand-strong": hexToTriplet(p.brandStrong),
    "--c-accent": hexToTriplet(p.accent),
    "--c-success": hexToTriplet(p.success),
    "--c-warning": hexToTriplet(p.warning),
    "--c-danger": hexToTriplet(p.danger),
    "--c-info": hexToTriplet(p.info),
    "--c-live": hexToTriplet(p.live),
  });

export const themeVars: Record<ThemeName, ReturnType<typeof vars>> = {
  dark: buildVars(darkPalette),
  light: buildVars(lightPalette),
};

export const palettes: Record<ThemeName, Palette> = {
  dark: darkPalette,
  light: lightPalette,
};
