// Starts local Firestore and Storage emulators, runs the rules and functions tests against them,
// stops them.
// Never touches a real project: "demo-" ids can't reach one.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findJava } from "../java.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const java = findJava();
if (!java) {
  console.error("The rules tests need Java 11 or newer (11 on Windows, 17 elsewhere). Install one or set JAVA_HOME.");
  process.exit(1);
}

const cli = join(here, "node_modules", "firebase-tools", "lib", "bin", "firebase.js");
if (!existsSync(cli)) {
  console.error("Run this first: npm --prefix firebase/tests ci");
  process.exit(1);
}

// functions.test.mjs and features.test.mjs run the compiled functions.
const functions = join(here, "..", "functions");
const build = spawnSync(process.execPath, [join(functions, "node_modules/typescript/bin/tsc"), "-p", functions], {
  stdio: "inherit",
});
if (build.status) process.exit(build.status);

// One part only: `npm run test:rules -- "the door"` (words from the names of tests), or `-- rules`
// `-- functions`, `-- features` or `-- page` for one of the files.
const [only] = process.argv.slice(2);
const all = ["rules", "functions", "features", "meet", "reviews", "audit", "page"];
const files = all.includes(only) ? [only] : all;
const pattern = only && !all.includes(only) ? ` --test-name-pattern="${only.replace(/"/g, "")}"` : "";

const { status } = spawnSync(
  process.execPath,
  [
    cli,
    "emulators:exec",
    "--project=demo-tipsy",
    `--config=${join(here, "..", "emulators.test.json")}`,
    "--only=firestore,storage",
    `node --test --test-reporter=spec${pattern} ${files.map((f) => `tests/${f}.test.mjs`).join(" ")}`,
  ],
  {
    // The emulators write their log files here.
    cwd: join(here, ".."),
    stdio: "inherit",
    env: { ...process.env, PATH: java + delimiter + process.env.PATH },
  },
);
process.exit(status ?? 1);
