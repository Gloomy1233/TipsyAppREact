/**
 * A class that doesn't exist is ignored without a word: the border of a chosen
 * answer was black for weeks, because `border-brand-mark` isn't a color.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwind from "tailwindcss";

const config = jest.requireActual("../../tailwind.config.js");
const root = join(__dirname, "../..");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : path.endsWith(".tsx") ? [path] : [];
  });
/** Words of the map's own drawing language, which look like classes. */
const MAP = ["text-color", "text-halo-color"];
const LOOKS_LIKE_ONE = /^-?(bg|text|border|rounded|p[xytblr]?|m[xytblr]?|gap(-[xy])?|[wh]|(min|max)-[wh]|items|self|inset(-[xy])?|top|left|right|bottom|opacity|font|leading|tracking|overflow|aspect|z)-[a-z0-9[\]/.%-]+$/;

test("every class in the app exists", async () => {
  const used = new Map<string, string>();
  for (const file of [...files(join(root, "app")), ...files(join(root, "src"))]) {
    for (const [, words] of readFileSync(file, "utf8").matchAll(/["'`]([^"'`\n]+)["'`]/g)) {
      for (const word of words!.split(/\s+/)) if (LOOKS_LIKE_ONE.test(word) && !MAP.includes(word)) used.set(word, file);
    }
  }
  expect(used.size).toBeGreaterThan(200);
  const content = [{ raw: [...used.keys()].join(" "), extension: "html" }];
  const { css } = await postcss([tailwind({ ...config, content })]).process("@tailwind utilities;", { from: undefined });
  const known = css.replace(/\\/g, "");
  expect([...used].filter(([name]) => !known.includes(`.${name}`))).toEqual([]);
});

/**
 * Android takes the padding of the box off a percentage, a browser doesn't: the
 * bar behind "100%" stopped at 90%. So it stands in an `absolute inset-0` of its
 * own, or in a box without padding, like the tab bar's.
 */
test("no part of a width is laid straight into a box with padding", () => {
  const NO_PADDING = ["TabBar.tsx"];
  const found = [...files(join(root, "app")), ...files(join(root, "src"))].filter((file) => {
    const text = readFileSync(file, "utf8");
    return /width: `\$\{[^`]*%`/.test(text) && /"absolute [^"]*\bleft-0\b[^"]*"/.test(text.replace(/"[^"]*\bright-0\b[^"]*"/g, ""));
  });
  expect(found.filter((file) => !NO_PADDING.some((name) => file.endsWith(name)))).toEqual([]);
});

/**
 * In a browser a list with a class isn't there: FlashList puts its own
 * `overflow: "hidden"` between the names of the classes, and `hidden` is one.
 * Two whole pages were empty that way. It fills its box by itself.
 */
test("no list has a class of its own", () => {
  const found = [...files(join(root, "app")), ...files(join(root, "src"))].filter((file) =>
    /<FlashList\b(?:[^<>]|=>)*?\bclassName=/.test(readFileSync(file, "utf8")),
  );
  expect(found).toEqual([]);
});
