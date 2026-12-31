/**
 * Looks into a finished Android app for things that must never reach a store:
 *
 *   npm run release:check -- path/to/app.apk      (or .aab)
 *
 * Without a path it takes the newest build under android/app/build/outputs.
 * With --web it also asks whether the pages the app links to are online.
 */
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const root = path.resolve(__dirname, "..");
const args = process.argv.slice(2);

const newest = () => {
  const dir = path.join(root, "android/app/build/outputs");
  const found = fs.existsSync(dir)
    ? fs
        .readdirSync(dir, { recursive: true })
        .map((f) => path.join(dir, String(f)))
        .filter((f) => /release.*\.(apk|aab)$/.test(f))
    : [];
  return found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
};

const file = args.find((a) => !a.startsWith("--")) ?? newest();
if (!file || !fs.existsSync(file)) {
  console.error("No build found. Run: npm run release:build, or give the path of an .apk or .aab.");
  process.exit(1);
}

/** The files in a zip, read from its table at the end. */
const unzip = (zip) => {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  const files = new Map();
  let at = zip.readUInt32LE(end + 16);
  for (let i = zip.readUInt16LE(end + 10); i > 0; i--) {
    const [packed, nameLength, extra, comment] = [20, 28, 30, 32].map((o, k) =>
      k === 0 ? zip.readUInt32LE(at + o) : zip.readUInt16LE(at + o),
    );
    const method = zip.readUInt16LE(at + 10);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength);
    files.set(name, () => {
      const from = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(from, from + packed);
      return method === 0 ? data : zlib.inflateRawSync(data);
    });
    at += 46 + nameLength + extra + comment;
  }
  return files;
};

const files = unzip(fs.readFileSync(file));
const read = (pattern) => {
  const name = [...files.keys()].find((n) => pattern.test(n));
  return name ? files.get(name)() : null;
};
const js = read(/assets\/index\.android\.bundle$/);
const manifest = read(/AndroidManifest\.xml$/);
/** Text sits in these files as one byte a letter, or two. */
const has = (data, text) => data.includes(Buffer.from(text, "utf8")) || data.includes(Buffer.from(text, "utf16le"));

const problems = [];
const must = (ok, problem) => ok || problems.push(problem);

must(js, "There is no JavaScript inside. This is a development build.");
must(manifest, "There is no manifest inside.");
if (js) {
  must(js.readUInt32LE(0) === 0x03bc1fc6, "The JavaScript isn't compiled by Hermes.");
  // The bundler leaves out what a release can't reach: the other Firebase, and
  // everything behind `__DEV__`. This sentence is only in src/dev/Gallery.tsx.
  must(has(js, "tipsyreact.firebaseapp.com"), "The live Firebase project isn't in it.");
  must(!has(js, "demo-tipsy"), "It talks to local emulators: EXPO_PUBLIC_EMULATOR_HOST was set.");
  must(!has(js, "One line about the night. "), "The design gallery is in it. This is development code.");
}
if (manifest) {
  must(!has(manifest, "debuggable"), "Anybody can debug it.");
  must(!has(manifest, "usesCleartextTraffic"), "It allows connections that aren't encrypted.");
  for (const p of ["ACCESS_FINE_LOCATION", "ACCESS_BACKGROUND_LOCATION", "READ_EXTERNAL_STORAGE", "SYSTEM_ALERT_WINDOW", "READ_CONTACTS", "AD_ID"])
    must(!has(manifest, p), `It asks for ${p}.`);
}
const keys = [...files.keys()].filter((n) => /\.(env|jks|keystore|p8|p12)$|service-?account/i.test(n));
must(keys.length === 0, `Key files are in it: ${keys.join(", ")}`);
const signed = [...files.keys()].find((n) => /META-INF\/.*\.(RSA|DSA|EC)$/.test(n));
if ((signed && has(files.get(signed)(), "Android Debug")) || has(fs.readFileSync(file), "Android Debug"))
  console.log("Note: signed with the test key of this computer. Fine for trying it, and no store accepts it.");

const { base, production } = require("../eas.json").build;
must({ ...base.env, ...production.env }.EXPO_PUBLIC_USE_DEMO === "0", "eas.json doesn't turn the demo off.");

const online = async () => {
  if (!args.includes("--web")) return;
  const pages = fs.readFileSync(path.join(root, "src/constants/links.ts"), "utf8");
  const site = pages.match(/SITE = "([^"]+)"/)[1];
  for (const page of ["privacy", "terms", "delete-account", "child-safety", "neighbour"]) {
    const url = `${site}/${page}/`;
    const answer = await fetch(url).then((r) => r.status, () => "no answer");
    must(answer === 200, `${url} isn't online (${answer}).`);
  }
};

online().then(() => {
  console.log(`${path.relative(root, path.resolve(file))}, ${(fs.statSync(file).size / 1e6).toFixed(1)} MB`);
  if (problems.length) {
    console.error(`Not ready for a store:\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  console.log("Nothing in it that shouldn't be.");
});
