/**
 * Draws the app icon, its Android versions, the splash door, the notification icon
 * and the store graphics: `npm run brand`. Needs Chrome or Edge, which turn the
 * drawings into PNG files.
 *
 * It is the door of `src/components/door/Door.tsx`, standing open: a coral leaf,
 * honey light in the gap. Change the drawing here, never the PNG files.
 */
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

/** From `src/theme/palette.ts`, the pastel look. An icon has only one. */
const C = {
  night: "#1E1026",
  wall: "#442A55",
  ink: "#2B1430",
  honey: "#E8BD7C",
  lamp: "#FFF3DC",
  coral: "#E8827C",
  pool: "#A3D3E6",
  pistachio: "#BCD79A",
  lilac: "#EDCEFF",
  text: "#FBF1FF",
  dim: "#CDB8D6",
};

const n = (x) => Number(x.toFixed(2));

/**
 * The leaf, hinged on the left and swung towards you, as Door.tsx turns it.
 * Returns a function from a point on the closed leaf to where it is seen.
 */
const swing = (width, height, degrees) => {
  const a = (degrees * Math.PI) / 180;
  const eye = width * 4;
  return (u, v) => {
    const near = eye / (eye - u * Math.sin(a));
    return [u * Math.cos(a) * near, (v - height / 2) * near + height / 2];
  };
};

/** A closed line through points on the leaf. */
const line = (at, points) =>
  points.map(([u, v], i) => `${i ? "L" : "M"}${at(u, v).map(n).join(" ")}`).join("") + "z";

const archPoints = (w, h) => {
  const r = w / 2;
  const top = Array.from({ length: 41 }, (_, i) => {
    const t = Math.PI - (Math.PI * i) / 40;
    return [r + r * Math.cos(t), r - r * Math.sin(t)];
  });
  return [...top, [w, h], [0, h]];
};

const archPath = (w, h) => `M0 ${h}V${w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${h}z`;

const circlePoints = (cx, cy, r) =>
  Array.from({ length: 32 }, (_, i) => [
    cx + r * Math.cos((i * Math.PI) / 16),
    cy + r * Math.sin((i * Math.PI) / 16),
  ]);

/** An open door 200 wide and 300 high, with its light on the floor below. */
const door = (id) => {
  const [w, h, frame] = [200, 300, 12];
  const [lw, lh] = [w - frame * 2, h - frame];
  const at = swing(lw, lh, 58);
  const strip = [...archPoints(lw, lh).slice(33, 41), [lw, lh], [lw - 14, lh]];
  return `
    <defs>
      <linearGradient id="${id}floor" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${C.honey}" stop-opacity=".85"/>
        <stop offset="1" stop-color="${C.honey}" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="${id}lamp" cx=".7" cy=".42" r=".6">
        <stop offset="0" stop-color="${C.lamp}"/><stop offset="1" stop-color="${C.lamp}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <path d="M70 ${h}H${w}L${w + 52} ${h + 58}H112z" fill="url(#${id}floor)"/>
    <path d="${archPath(w, h)}" fill="${C.honey}"/>
    <path d="${archPath(w, h)}" fill="url(#${id}lamp)"/>
    <g transform="translate(${frame} ${frame})">
      <path d="${line(at, archPoints(lw, lh))}" fill="${C.coral}"/>
      <path d="${line(at, strip)}" fill="${C.lamp}"/>
      <path d="${line(at, circlePoints(lw - 42, lh * 0.56, 15))}" fill="${C.ink}"/>
    </g>`;
};

/** The same door in one color, for Android's themed icons and the status bar. */
const plainDoor = (rim) => {
  const [w, h] = [200, 300];
  const lw = w - rim;
  const at = swing(lw, h - rim, 52);
  const inner = `M${rim} ${h}V${w / 2}a${w / 2 - rim} ${w / 2 - rim} 0 0 1 ${w - rim * 2} 0V${h}z`;
  return `
    <path fill-rule="evenodd" fill="#fff" d="${archPath(w, h)}${inner}"/>
    <g transform="translate(${rim / 2} ${rim / 2})">
      <path fill-rule="evenodd" fill="#fff" d="${line(at, archPoints(lw, h - rim))}${line(at, circlePoints(lw - 48, h * 0.54, 19))}"/>
    </g>`;
};

/** Puts a 200 x 300 drawing in the middle of a square canvas, `height` high. */
const middle = (size, height, drawing, dx = 0, dy = 0) => {
  const s = height / 300;
  return `<g transform="translate(${n((size - 200 * s) / 2 + dx)} ${n((size - height) / 2 + dy)}) scale(${n(s)})">${drawing}</g>`;
};

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const fill = (w, h, color) => `<rect width="${w}" height="${h}" fill="${color}"/>`;

const closed = (x, y, width, paint) => {
  const s = width / 200;
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="${archPath(200, 300)}" fill="${C.honey}"/>
    <path transform="translate(8 8)" d="${archPath(184, 292)}" fill="${paint}"/>
    <circle cx="164" cy="172" r="11" fill="${C.ink}"/><circle cx="100" cy="84" r="12" fill="${C.ink}"/></g>`;
};

const font = path
  .join(
    root,
    "node_modules/@expo-google-fonts/sofia-sans-extra-condensed/800ExtraBold/SofiaSansExtraCondensed_800ExtraBold.ttf",
  )
  .replace(/\\/g, "/");

const feature = svg(
  1024,
  500,
  `${fill(1024, 500, C.wall)}<rect y="412" width="1024" height="88" fill="${C.night}"/>
  ${closed(548, 232, 120, C.pool)}
  <g transform="translate(700 112)">${door("f")}</g>
  ${closed(944, 232, 120, C.pistachio)}
  <g font-family="Tipsy" fill="${C.text}"><text x="64" y="236" font-size="176">Tipsy</text>
  <text x="68" y="304" font-size="46" fill="${C.lilac}">Knock. Get in. Get the address.</text></g>`,
);

/** `clear` keeps what isn't drawn see-through. Apple refuses an app icon like that. */
const files = [
  ["assets/icon.png", 1024, 1024, svg(1024, 1024, fill(1024, 1024, C.wall) + middle(1024, 640, door("i"), 0, -28))],
  // Android cuts these two to any shape. Only a circle of 626 in the middle is always seen.
  ["assets/adaptive-icon.png", 1024, 1024, svg(1024, 1024, middle(1024, 460, door("a"), 0, -20)), "clear"],
  ["assets/monochrome-icon.png", 1024, 1024, svg(1024, 1024, middle(1024, 460, plainDoor(22), 0, -8)), "clear"],
  ["assets/splash-icon.png", 1024, 1024, svg(1024, 1024, middle(1024, 560, door("s"), 0, -28)), "clear"],
  ["assets/notification-icon.png", 1024, 1024, svg(1024, 1024, middle(1024, 900, plainDoor(26))), "clear"],
  ["docs/release/graphics/play-icon-512.png", 512, 512, svg(512, 512, fill(512, 512, C.wall) + middle(512, 320, door("p"), 0, -14))],
  ["docs/release/graphics/feature-graphic-1024x500.png", 1024, 500, feature],
];

const browser = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p) => p && fs.existsSync(p));
if (!browser) {
  console.error("No Chrome or Edge found. Set CHROME_PATH.");
  process.exit(1);
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), "tipsy-brand-"));
for (const [name, w, h, drawing, clear] of files) {
  const page = path.join(work, "page.html");
  fs.writeFileSync(
    page,
    `<style>@font-face{font-family:Tipsy;src:url("file:///${font}")}body{margin:0;overflow:hidden}svg{display:block}</style>${drawing}`,
  );
  const out = path.join(root, name);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync(
    browser,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--allow-file-access-from-files",
      `--user-data-dir=${path.join(work, "profile")}`,
      "--force-device-scale-factor=1",
      "--virtual-time-budget=2000",
      ...(clear ? ["--default-background-color=00000000"] : []),
      `--window-size=${w},${h}`,
      `--screenshot=${out}`,
      `file:///${page.replace(/\\/g, "/")}`,
    ],
    { stdio: "ignore" },
  );
  const png = fs.readFileSync(out);
  const size = [png.readUInt32BE(16), png.readUInt32BE(20)];
  if (size[0] !== w || size[1] !== h) throw new Error(`${name} came out ${size.join(" x ")}`);
  console.log(`${name} ${w} x ${h}`);
}
fs.rmSync(work, { recursive: true, force: true });
