// What guests say about a host, and who shows up. Mostly: who can't play with it.
// Run: npm run test:rules -- reviews
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { load, start } from "./functions.fixtures.mjs";

const { db, Timestamp, inHours, get, person, row, party, refused } = start("demo-tipsy-reviews");
const { reviewParty, countReviews, forgetVoices, keepRecord, REVIEW_MS } = load("reviews");
const { cleanUp, KEPT } = load("cleanup");

const GUESTS = ["g1", "g2", "g3", "g4", "g5", "g6"];
const put = (docs) => Promise.all(Object.entries(docs).map(([path, data]) => db.doc(path).set(data, { merge: true })));
const days = (n) => inHours(24 * n);
const say = (who, again = "yes", good = [], eventId = "past") => reviewParty(db, who, { eventId, again, good });
const score = async () => (await get("users/host")).hostScore;
/** A party of the host's that is over, with these people checked in. */
const past = (id, guests, more = {}) =>
  put({
    [`events/${id}`]: party({ id, status: "ended", startsAt: days(-1), endsAt: inHours(-18), ...more }),
    ...Object.fromEntries(guests.map((g) => [`eventMembers/${id}_${g}`, row(id, g, { checkedInAt: days(-1) })])),
  });

beforeEach(async () => {
  await put(Object.fromEntries(GUESTS.map((id) => [`users/${id}`, person(id, { createdAt: days(-90) })])));
  await past("past", GUESTS);
});

describe("what guests say about a host", () => {
  test("nothing shows until five have spoken, then all at once", async () => {
    for (const g of GUESTS.slice(0, 4)) await say(g, "yes", ["warm"]);
    assert.equal(await score(), undefined);
    await say("g5", "no", ["music"]);
    assert.equal(await score(), undefined, "a host must not see the number move after one answer");
    await countReviews(db, "past");
    assert.deepEqual(await score(), { again: 4, of: 5, liked: { safe: 0, warm: 4, music: 1, people: 0, described: 0 } });
    assert.equal((await db.collection("reviews").get()).size, 0);
  });

  test("four voices at a party are too few to hide among: they count for nothing", async () => {
    for (const g of GUESTS.slice(0, 4)) await say(g);
    await countReviews(db, "past");
    assert.equal(await score(), undefined);
    assert.equal((await db.collection("hostVoices").get()).size, 0);
    assert.equal((await db.collection("reviews").get()).size, 0);
  });

  test("the same friends at ten parties are still five voices", async () => {
    for (const id of ["one", "two", "three"]) {
      await past(id, GUESTS.slice(0, 5));
      for (const g of GUESTS.slice(0, 5)) await say(g, "yes", [], id);
      await countReviews(db, id);
    }
    assert.equal((await score()).of, 5);
  });

  test("somebody who changes their mind replaces their own voice", async () => {
    for (const g of GUESTS) await say(g, "no");
    await say("g1", "yes");
    await countReviews(db, "past");
    const { again, of } = await score();
    assert.deepEqual({ again, of }, { again: 1, of: 6 });
    // Run twice, as functions sometimes are.
    await countReviews(db, "past");
    assert.equal((await score()).of, 6);
  });

  test("only who was really there", async () => {
    await put({ "eventMembers/past_g1": { checkedInAt: null }, "events/past": { coHostIds: ["g2"] } });
    await assert.rejects(say("g1"), refused("review-not-there"));
    await assert.rejects(say("g2"), refused("review-not-there"));
    await assert.rejects(say("host"), refused("review-not-there"));
    await assert.rejects(say("mallory"), refused("review-not-there"));
  });

  test("not before the end, and not after five days", async () => {
    await put({ "events/past": { status: "live", endsAt: inHours(2) } });
    await assert.rejects(say("g1"), refused("review-early"));
    await put({ "events/past": { status: "ended", endsAt: Timestamp.fromMillis(Date.now() - REVIEW_MS - 1000) } });
    await assert.rejects(say("g1"), refused("review-late"));
    await put({ "events/past": { status: "cancelled", endsAt: inHours(-2) } });
    await assert.rejects(say("g1"), refused("review-early"));
  });

  test("friends from before don't count. Friends made at the party do", async () => {
    await put({
      "friends/g1_host": { userIds: ["g1", "host"], status: "accepted", acceptedAt: days(-30) },
      "friends/g2_host": { userIds: ["g2", "host"], status: "accepted", acceptedAt: inHours(-20) },
    });
    await assert.rejects(say("g1"), refused("review-friend"));
    for (const g of GUESTS.slice(1)) await say(g);
    await countReviews(db, "past");
    assert.equal((await score()).of, 5);
  });

  test("accounts made for the party don't count, and the host can't see that", async () => {
    await put({ "users/g1": { createdAt: days(-2) }, "users/g2": { createdAt: days(-1) } });
    for (const g of GUESTS) await say(g);
    await countReviews(db, "past");
    assert.equal(await score(), undefined, "two new accounts leave four voices");
  });

  test("somebody taken off the list after they answered doesn't count", async () => {
    for (const g of GUESTS) await say(g);
    await db.doc("eventMembers/past_g1").delete();
    await db.doc("eventMembers/past_g2").delete();
    await countReviews(db, "past");
    assert.equal(await score(), undefined);
  });

  test("nonsense is refused", async () => {
    await assert.rejects(say("g1", "always"), refused("bad-request"));
    await assert.rejects(say("g1", "yes", ["warm", "music", "safe", "people"]), refused("bad-request"));
    await assert.rejects(say("g1", "yes", ["cheap drinks"]), refused("bad-request"));
    await assert.rejects(say("g1", "yes", [], "nowhere"), refused("no-event"));
  });

  test("counted by the clean-up five days after the end", async () => {
    for (const g of GUESTS) await say(g);
    const end = Date.now();
    await put({ "cleanups/past_score": { eventId: "past", kind: "score", dueAt: Timestamp.fromMillis(end + KEPT.score) } });
    await cleanUp(db, end + KEPT.score - 60_000);
    assert.equal(await score(), undefined);
    await cleanUp(db, end + KEPT.score);
    assert.equal((await score()).of, 6);
  });

  test("who leaves Tipsy takes their voice along", async () => {
    for (const g of GUESTS) await say(g);
    await countReviews(db, "past");
    await forgetVoices(db, "g1");
    assert.equal((await score()).of, 5);
    await forgetVoices(db, "g2");
    assert.equal(await score(), null, "too few are left to hide among");
    await forgetVoices(db, "host");
    assert.equal((await db.collection("hostVoices").get()).size, 0);
  });
});

describe("who shows up", () => {
  test("came, stayed away, and parties that say nothing", async () => {
    await past("came", GUESTS);
    await past("away", GUESTS.slice(1));
    await put({ "eventMembers/away_g1": row("away", "g1", { checkedInAt: null }) });
    // Nobody checked in here, this one was called off, and that one is still to come.
    await past("nodoor", []);
    await put({ "eventMembers/nodoor_g1": row("nodoor", "g1", { checkedInAt: null }) });
    await past("off", GUESTS.slice(1), { status: "cancelled" });
    await put({ "eventMembers/off_g1": row("off", "g1", { checkedInAt: null }) });
    await put({ "eventMembers/e_g1": row("e", "g1", { checkedInAt: null }) });
    await keepRecord(db, "e", "g1");
    assert.deepEqual(await get("events/e/records/g1"), { came: 2, of: 3 });
    await keepRecord(db, "e", "zoe");
    assert.deepEqual(await get("events/e/records/zoe"), { came: 0, of: 0 });
  });
});
