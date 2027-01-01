import { PAINT_NAMES as PAINTS, palettes, type LookName, type ThemeName } from "@/theme/palette";

/** WCAG 2.2, 1.4.3: 4.5 for text. 1.4.11: 3 for icons and what a control is made of. */
const TEXT = 4.5;
const SHAPE = 3;

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** `top` at `alpha` over `under`, as a phone would draw it. */
const over = (top: number[], alpha: number, under: number[]) =>
  top.map((c, i) => Math.round(c * alpha + under[i] * (1 - alpha)));

const contrast = (a: string, b: string) => ratio(channels(a), channels(b));

/** Every pair the app puts together, in one look and theme. */
function pairs(look: LookName, theme: ThemeName): { what: string; value: number; least: number }[] {
  const p = palettes[look][theme];
  const walls = { app: p.app, surface: p.surface, elevated: p.elevated, sunken: p.sunken };
  const out: { what: string; value: number; least: number }[] = [];
  const add = (what: string, value: number, least = TEXT) => out.push({ what, value, least });

  for (const [wall, color] of Object.entries(walls)) {
    add(`ink on ${wall}`, contrast(p.ink, color));
    add(`dim on ${wall}`, contrast(p.inkDim, color));
    add(`faint on ${wall}`, contrast(p.inkFaint, color));
    add(`danger on ${wall}`, contrast(p.danger, color));
    for (const paint of PAINTS) add(`${paint} mark on ${wall}`, contrast(p.mark[paint], color));
  }
  for (const paint of PAINTS) {
    add(`ink on ${paint} paint`, contrast(p.onPaint, p.paint[paint]));
    add(`ink on ${paint} wash`, contrast(p.ink, p.wash[paint]));
    add(`dim on ${paint} wash`, contrast(p.inkDim, p.wash[paint]));
    add(`${paint} mark on its wash`, contrast(p.mark[paint], p.wash[paint]));
    add(`words on the ${paint} stage`, contrast(p.onStage, p.stage[paint]));
    add(`small words on the ${paint} stage`, contrast(p.onStageDim, p.stage[paint]));
  }
  p.posters.forEach((c, i) => add(`words on poster ${i}`, contrast(c.on, c.wall)));
  for (const [role, job] of Object.entries(p.jobs)) {
    add(`ink on ${role}`, contrast(job.on, job.fill));
    add(`${role} mark on its wash`, contrast(job.mark, job.wash));
    for (const [wall, color] of Object.entries(walls)) add(`${role} mark on ${wall}`, contrast(job.mark, color));
  }
  add("danger on its wash", contrast(p.danger, p.dangerWash));
  add("text on solid danger", contrast(p.onDanger, p.danger));
  // The time inside my own message: `text-on-paint/75`.
  const lilac = channels(p.paint.lilac);
  add("time on my message", ratio(over(channels(p.onPaint), 0.75, lilac), lilac));
  // Buttons on a photo, over the worst photo there is: a white one. `bg-black/55`.
  add("white on glass", ratio(channels(p.onPhoto), over([0, 0, 0], 0.55, [255, 255, 255])));
  add("street names", contrast(p.map.label, p.map.ground));
  add("water names", contrast(p.map.waterLabel, p.map.water));
  // The leaf of every door against its own ink, and an avatar ring against the wall.
  add("story ring", contrast(p.mark[theme === "dark" ? "honey" : "coral"], p.app), SHAPE);
  return out;
}

test.each([
  ["pastel", "light"],
  ["pastel", "dark"],
  ["neon", "light"],
  ["neon", "dark"],
  ["material", "light"],
  ["material", "dark"],
] as const)("everything in %s %s can be read", (look, theme) => {
  const all = pairs(look, theme);
  const short = all.filter((x) => x.value < x.least).map((x) => `${x.what}: ${x.value.toFixed(2)}`);
  expect(short).toEqual([]);
  expect(all.length).toBeGreaterThan(70);
});

test.each(["pastel", "neon"] as const)("in %s the paint stays when the light changes", (look) => {
  expect(palettes[look].light.paint).toEqual(palettes[look].dark.paint);
  expect(palettes[look].light.onPaint).toBe(palettes[look].dark.onPaint);
});
