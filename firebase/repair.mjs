// Repairs data written before the new security rules. What it does: functions/src/repair.ts.
//
//   node firebase/repair.mjs <project id>            only says what it would change
//   node firebase/repair.mjs <project id> --write    changes it
//
// Needs `npm run functions:build` and GOOGLE_APPLICATION_CREDENTIALS. See docs/renewal/NEEDS-YOU.md.
import { createRequire } from "node:module";

const [projectId, flag] = process.argv.slice(2);
if (!projectId || projectId.startsWith("--") || (flag && flag !== "--write")) {
  console.error("Usage: node firebase/repair.mjs <project id> [--write]");
  process.exit(1);
}
const write = flag === "--write";

const require = createRequire(new URL("./functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { repair } = require("./lib/repair.js");

initializeApp({ projectId });
const report = await repair(getFirestore(), write);

const say = (text, list) => {
  console.log(`${String(list.length).padStart(5)}  ${text}`);
  return list;
};
console.log(`\n${projectId}: ${write ? "changed" : "would change (nothing was written)"}`);
say("parties whose map point gave the address away", report.points);
say("private parties that showed their plan to everyone", report.details);
say("names that weren't reserved", report.handles);
say("people who couldn't be found by name", report.search);
say("profiles that showed a push token or a position", report.exposed);
console.log("\nFor you to look at (never changed):");
for (const line of [
  ...say("names used by two accounts", report.handlesTaken),
  ...say("direct chats with the wrong people in them", report.chats),
  ...say("documents that can't be read", report.broken),
]) {
  console.log(`         ${line}`);
}
