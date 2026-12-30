// The local Firebase emulators, filled with the demo city.
//   npm run emulators         start them for the app. Ctrl+C stops them, and forgets everything
//   npm run emulators:check   run the app's live backend code against them, then stop
// Never touches a real project: "demo-" ids can't reach one, and saved Google logins are hidden.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findJava } from "./java.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const java = findJava();
const cli = join(here, "tests", "node_modules", "firebase-tools", "lib", "bin", "firebase.js");
if (!java || !existsSync(cli)) {
  console.error(java ? "Run this first: npm run setup" : "The emulators need Java 11 or newer. Install one or set JAVA_HOME.");
  process.exit(1);
}
const functions = join(here, "functions");
const build = spawnSync(process.execPath, [join(functions, "node_modules/typescript/bin/tsc"), "-p", functions], {
  stdio: "inherit",
});
if (build.status) process.exit(build.status);

const temp = mkdtempSync(join(tmpdir(), "tipsy-emulators-"));
const env = {
  ...process.env,
  PATH: java + delimiter + process.env.PATH,
  APPDATA: temp,
  CLOUDSDK_CONFIG: temp,
  // Loading the functions takes longer than the usual ten seconds on a slow computer.
  FUNCTIONS_DISCOVERY_TIMEOUT: "90",
};
delete env.GOOGLE_APPLICATION_CREDENTIALS;
const firebase = (...args) =>
  spawnSync(process.execPath, [cli, ...args, "--project=demo-tipsy", `--config=${join(root, "firebase.json")}`], {
    // Its logs and exports go to the folder it starts in. In the project, whatever watches the
    // files there (the app's dev server) would keep Windows from moving the export.
    cwd: temp,
    stdio: "inherit",
    env,
  }).status;
const script = (name) => `node "${join(root, "scripts", name)}"`;

// First without the functions: they would answer every document of the city, one after the other,
// and keep everything the app does waiting for minutes.
const city = join(temp, "city");
const only = "--only=auth,firestore,storage";
let status = firebase("emulators:exec", only, `--export-on-exit=${city}`, script("seed-emulator.cjs"));
if (!status) {
  status = process.argv.includes("--check")
    ? firebase("emulators:exec", `${only},functions`, `--import=${city}`, script("check-live.cjs"))
    : firebase("emulators:start", `${only},functions`, `--import=${city}`);
}
rmSync(temp, { recursive: true, force: true });
process.exit(status ?? 0);
