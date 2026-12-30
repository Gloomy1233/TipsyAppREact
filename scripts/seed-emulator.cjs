/**
 * Fills empty local Firebase emulators with the demo city. `npm run emulators` runs it.
 * Then every demo handle can sign in as `<handle>@tipsy.demo`, password `tipsy-demo`.
 *
 * Can't reach a real project: the project id is fixed and starts with "demo-",
 * the addresses are this computer's, and it stops if anything points elsewhere.
 */
require("./load-ts.cjs");
const path = require("node:path");
const { createRequire } = require("node:module");

const PROJECT = "demo-tipsy";
const HOST = "127.0.0.1";
const HUB = `http://${HOST}:4400`;
const PASSWORD = "tipsy-demo";

const stop = (why) => {
  console.error(`Nothing was written. ${why}`);
  process.exit(1);
};

// Somebody who sets one of these wants another place than the emulators on this computer.
const { env } = process;
const isHere = (address) => /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(address);
for (const name of ["FIRESTORE_EMULATOR_HOST", "FIREBASE_AUTH_EMULATOR_HOST"]) {
  if (env[name] && !isHere(env[name])) stop(`${name} isn't this computer.`);
}
for (const name of ["GCLOUD_PROJECT", "GOOGLE_CLOUD_PROJECT", "GOOGLE_APPLICATION_CREDENTIALS"]) {
  const value = env[name];
  if (value && value !== PROJECT) stop(`${name} is set, so this could be about a real project. Unset it first.`);
}
if (process.argv.length > 2) stop("This script takes no options: it only knows the local emulators.");

async function main() {
  const emulators = await fetch(`${HUB}/emulators`)
    .then((r) => r.json())
    .catch(() => stop("The emulators aren't running. Start them first: npm run emulators"));
  if (!emulators.firestore || !emulators.auth) stop("The auth and firestore emulators have to run.");
  // The city already has its counters and news. Functions would make them all again.
  if (emulators.functions) stop("The functions are running already. Start again with: npm run emulators");
  // The client library talks to these two, and to nothing else.
  process.env.FIRESTORE_EMULATOR_HOST = `${HOST}:${emulators.firestore.port}`;
  process.env.FIREBASE_AUTH_EMULATOR_HOST = `${HOST}:${emulators.auth.port}`;

  const fromFunctions = createRequire(path.resolve(__dirname, "../firebase/functions/package.json"));
  const { initializeApp } = fromFunctions("firebase-admin/app");
  const { getAuth } = fromFunctions("firebase-admin/auth");
  const { getFirestore, Timestamp } = fromFunctions("firebase-admin/firestore");
  const { buildDemoCity, HALFWAY_USER_ID } = require("../src/services/api/seed");
  const { demoDocuments } = require("./demo-documents");

  initializeApp({ projectId: PROJECT });
  const db = getFirestore();
  const city = buildDemoCity();
  const people = city.users.map((u) => ({ uid: u.id, email: `${u.handle}@tipsy.demo` }));
  people.push({ uid: HALFWAY_USER_ID, email: "halfway@tipsy.demo" });
  await Promise.all(people.map((p) => getAuth().createUser({ ...p, password: PASSWORD })));

  const docs = [...demoDocuments(city, (ms) => Timestamp.fromMillis(ms))];
  const batches = [];
  for (let i = 0; i < docs.length; i += 400) {
    const batch = db.batch();
    docs.slice(i, i + 400).forEach(([at, data]) => batch.set(db.doc(at), data));
    batches.push(batch.commit());
  }
  await Promise.all(batches);
  console.log(`${docs.length} documents and ${people.length} accounts in the local emulators.`);
  console.log(`Sign in as alexp@tipsy.demo, or any other handle, with the password ${PASSWORD}.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
