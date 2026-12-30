// The page behind the note in the lift: its own script, against the real rules. Run: npm run test:rules -- page
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDocs, collection, serverTimestamp, setDoc, Timestamp } from "firebase/firestore";

const file = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const script = file("../../web/neighbour/index.html").match(/<script>([\s\S]*)<\/script>/)[1];
// Its own project: the other files empty theirs between tests.
const projectId = "demo-tipsy-page";
const TOKEN = "Lift2demoPageTest001";
const NOTE = `neighbourNotes/${TOKEN}`;
const MINUTE = 60_000;

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId, firestore: { host: "127.0.0.1", port: 8188, rules: file("../firestore.rules") } });
});
after(() => env?.cleanup());
const write = (path, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), path), data, { merge: true }));
const signals = async () => {
  let all;
  await env.withSecurityRulesDisabled(async (c) => {
    all = (await getDocs(collection(c.firestore(), `${NOTE}/signals`))).docs.map((d) => d.data().kind);
  });
  return all;
};

beforeEach(async () => {
  await env.clearFirestore();
  const now = Date.now();
  await write(NOTE, { startsAt: Timestamp.fromMillis(now - MINUTE), endsAt: Timestamp.fromMillis(now + 60 * MINUTE), answer: null, seenAt: null, mutedUntil: null, closed: false });
});

/** Opens the page on a phone. `online` can be switched off. */
function open(token = TOKEN) {
  const parts = Object.fromEntries(["says", "bit", "far", "trouble"].map((id) => [id, { textContent: "", hidden: true, disabled: false }]));
  const phone = { ...parts, online: true, again: null };
  const local = (text) => text.replaceAll("demo-tipsy", projectId).replace(":8080", ":8188");
  // The page knows the project by its own name, so the answers are named back as well.
  const talk = async (url, init) => {
    const answer = await fetch(local(url), { ...init, body: local(init.body) });
    return new Response((await answer.text()).replaceAll(projectId, "demo-tipsy"), { status: answer.status });
  };
  vm.runInNewContext(script, {
    location: { hostname: "127.0.0.1", hash: `#${token}` },
    navigator: { language: "en-GB" },
    document: { documentElement: {}, hidden: false, getElementById: (id) => parts[id], addEventListener() {} },
    setInterval: (work) => (phone.again = work),
    fetch: (url, init) => (phone.online ? talk(url, init) : Promise.reject(new Error("offline"))),
    Date, Promise, Error, JSON, Math, String,
  });
  return phone;
}
async function until(check, what) {
  for (let i = 0; i < 100; i++) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.fail(typeof what === "function" ? what() : what);
}

test("a bit loud, then far too loud, and the answer arrives", async () => {
  const phone = open();
  await until(() => !phone.bit.hidden && !phone.far.hidden, "no buttons");
  assert.match(phone.says.textContent, /^Music tonight until/);
  phone.bit.onclick();
  await until(() => /^Sent at .* Not seen yet/.test(phone.says.textContent), () => phone.trouble.textContent);
  assert.equal(phone.bit.hidden, true);
  phone.far.onclick();
  await until(() => phone.far.hidden, "far didn't go through");
  assert.deepEqual(await signals(), ["far"]);

  // Somebody else in the building.
  const other = open();
  await until(() => /^Someone told them/.test(other.says.textContent), () => other.says.textContent);

  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), NOTE), { answer: "down", seenAt: serverTimestamp() }, { merge: true }));
  phone.again();
  await until(() => /^Seen at .*turning it down/.test(phone.says.textContent), () => phone.says.textContent);
});

test("never a false Sent", async () => {
  const phone = open();
  await until(() => !phone.bit.hidden, "no buttons");
  phone.online = false;
  phone.bit.onclick();
  await until(() => phone.trouble.textContent === "Not sent. Try again.", () => phone.trouble.textContent);
  assert.doesNotMatch(phone.says.textContent, /Sent/);
  assert.deepEqual(await signals(), []);
});

test("no buttons when it is over, paused, closed or unknown", async () => {
  const cases = [
    [{ mutedUntil: Timestamp.fromMillis(Date.now() + MINUTE) }, /^They heard you/],
    [{ mutedUntil: null, closed: true }, /isn't in use/],
    [{ closed: false, endsAt: Timestamp.fromMillis(Date.now() - 1000) }, /^It's over/],
  ];
  for (const [change, words] of cases) {
    await write(NOTE, change);
    const phone = open();
    await until(() => words.test(phone.says.textContent), () => phone.says.textContent);
    assert.ok(phone.bit.hidden && phone.far.hidden);
  }
  const lost = open("nothing");
  await until(() => /isn't in use/.test(lost.says.textContent), () => lost.says.textContent);
});
