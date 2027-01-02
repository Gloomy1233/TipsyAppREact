// Meeting people at a party, on the server: what it believes, whom it tells, what it forgets.
// What may happen in the room itself is tested in tests/unit/meet-room.test.ts.
// Run: npm run test:rules -- meet
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { load, start } from "./functions.fixtures.mjs";

const { db, Timestamp, inHours, get, person, row, party, refused } = start("demo-tipsy-meet");
const { meet, leaveRoom, forgetMeets } = load("meet");
const logic = load("logic");
const safety = load("safety");
const { cleanUp, KEPT } = load("cleanup");

const HERE = ["alice", "bob", "zoe"];
const put = (docs) => Promise.all(Object.entries(docs).map(([path, data]) => db.doc(path).set(data, { merge: true })));
const born = (years) => ({ birthDate: Timestamp.fromMillis(Date.now() - years * 365.25 * 86_400_000) });
const act = (who, action, more = {}) => meet(db, who, { eventId: "e", action, ...more });
const join = (who, more = {}) => act(who, { do: "join", as: "unsaid", wish: "everyone", clue: null, ...more });
const meets = async () => (await db.collection("events/e/meets").get()).docs.map((d) => d.data());
const play = async (...who) => {
  for (const id of who) await join(id);
};

beforeEach(async () => {
  await put({
    "events/e": party({ status: "live", startsAt: inHours(-1), endsAt: inHours(5) }),
    "users/zoe": person("zoe"),
    ...Object.fromEntries(HERE.map((id) => [`eventMembers/e_${id}`, row("e", id, { checkedInAt: Timestamp.now() })])),
    ...Object.fromEntries([...HERE, "host"].map((id) => [`users/${id}/private/account`, born(25)])),
  });
});

describe("meeting people", () => {
  test("two join, one asks, both tap, and a window goes on", async () => {
    await join("alice", { as: "woman", clue: "  Red shirt  " });
    await join("bob", { as: "man" });
    const { as, clue, lights } = await get("events/e/players/alice");
    assert.deepEqual({ as, clue, lights }, { as: "woman", clue: "Red shirt", lights: 0 });
    await act("alice", { do: "find" });
    const [pair] = await meets();
    assert.deepEqual([...pair.userIds].sort(), ["alice", "bob"]);
    assert.equal(pair.people.alice.name, (await get("users/alice")).displayName);
    await assert.rejects(act("alice", { do: "picture", meetId: pair.id, picture: (pair.pictures.bob + 1) % 6 }), refused("meet-wrong-picture"));
    await act("alice", { do: "picture", meetId: pair.id, picture: pair.pictures.bob });
    await act("bob", { do: "picture", meetId: pair.id, picture: pair.pictures.alice });
    assert.equal((await get(`events/e/meets/${pair.id}`)).state, "done");
    assert.equal((await get("events/e/live/street")).lights, 1);
    assert.equal((await get("events/e/players/bob")).lights, 1);
  });

  test("nobody learns what the others are looking for", async () => {
    await join("alice", { as: "woman", wish: "men", clue: "Red shirt" });
    const street = JSON.stringify(await get("events/e/live/street"));
    assert.match(street, /alice/);
    assert.doesNotMatch(street, /woman|wish|men"|Red shirt/);
    // Not even the host: what you can't see can't be counted.
    assert.deepEqual(Object.keys((await get("events/e/live/street")).people[0]).sort(), ["avatarUrl", "lights", "name", "userId"]);
  });

  test("only who is there, over 18, while it is on and the host wants it", async () => {
    await put({ "eventMembers/e_bob": { checkedInAt: null } });
    await assert.rejects(join("bob"), refused("meet-not-here"));
    await assert.rejects(join("mallory"), refused("meet-not-here"));
    await put({ "users/alice/private/account": born(17) });
    await assert.rejects(join("alice"), refused("meet-adults"));
    await db.doc("users/alice/private/account").delete();
    await assert.rejects(join("alice"), refused("age-needed"));
    // A host is always there.
    await join("host");
    await put({ "events/e": { off: ["meet"] } });
    await assert.rejects(join("zoe"), refused("meet-off"));
    await put({ "events/e": { off: [], endsAt: inHours(-1) } });
    await assert.rejects(join("zoe"), refused("over"));
    // Getting out always works.
    await act("host", { do: "leave" });
    assert.equal((await get("events/e/players/host")).in, false);
    await put({ "events/e": { startsAt: inHours(1), endsAt: inHours(5) } });
    await assert.rejects(join("zoe"), refused("meet-not-here"));
    await assert.rejects(meet(db, "zoe", { eventId: "nowhere", action: { do: "find" } }), refused("no-event"));
  });

  test("nonsense from the outside is refused", async () => {
    for (const action of [
      null,
      { do: "win" },
      { do: "join", as: "alien", wish: "everyone" },
      { do: "join", as: "man", wish: "everyone", clue: 7 },
      { do: "picture", meetId: "a/b", picture: 1 },
      { do: "picture", meetId: "a", picture: -1 },
      { do: "duel", userId: "bob", card: 1e9 },
    ])
      await assert.rejects(act("alice", action), refused("bad-request"), JSON.stringify(action));
    // A name in the message isn't believed.
    await join("alice", { name: "Somebody Else", clue: "x".repeat(500) });
    const room = await get("events/e/private/meet");
    assert.equal(room.players.alice.name, (await get("users/alice")).displayName);
    assert.equal(room.players.alice.clue.length, 60);
  });

  test("blocked people are never sent to each other, also when one of them only waits", async () => {
    await put({ "users/alice/private/hidden": { ids: ["bob"] }, "users/bob/private/hidden": { ids: ["alice"] } });
    await play("alice", "bob");
    await act("alice", { do: "find" });
    assert.equal((await get("events/e/players/alice")).nobody, "none");
    await assert.rejects(act("alice", { do: "duel", userId: "bob", card: 1 }), refused("meet-gone"));
    // Bob coming back doesn't end Alice's waiting. Zoe does.
    await act("bob", { do: "leave" });
    await join("bob");
    assert.deepEqual(await meets(), []);
    await join("zoe");
    assert.deepEqual([...(await meets())[0].userIds].sort(), ["alice", "zoe"]);
  });

  test("friends come last: they know each other", async () => {
    await put({ "friends/alice_bob": { userIds: ["alice", "bob"], status: "accepted" } });
    await play("alice", "bob", "zoe");
    await act("alice", { do: "find" });
    assert.ok((await meets())[0].userIds.includes("zoe"));
  });

  test("a card that ends early is gone for both, without a word", async () => {
    await play("alice", "bob");
    await act("alice", { do: "find" });
    const [pair] = await meets();
    await act("bob", { do: "skip", meetId: pair.id });
    assert.deepEqual(await meets(), []);
    assert.equal((await db.collection("notifications").get()).size, 0);
    // And nobody can end somebody else's.
    await join("zoe");
    await act("zoe", { do: "find" });
    const [other] = await meets();
    const third = ["alice", "bob"].find((id) => !other.userIds.includes(id));
    await act(third, { do: "skip", meetId: other.id });
    assert.equal((await meets()).length, 1);
    await assert.rejects(act(third, { do: "picture", meetId: other.id, picture: 1 }), refused("meet-gone"));
  });

  test("two at the same moment: nobody gets two people", async () => {
    await play("alice", "bob", "zoe");
    await Promise.all(HERE.map((id) => act(id, { do: "find" })));
    assert.equal((await meets()).length, 1);
  });

  test("off the guest list is out of the game", async () => {
    await play("alice", "bob");
    await act("alice", { do: "find" });
    const before = await get("eventMembers/e_bob");
    await db.doc("eventMembers/e_bob").delete();
    for (let i = 0; i < 2; i++) await logic.memberChanged(db, before, undefined);
    assert.deepEqual(await meets(), []);
    assert.deepEqual((await get("events/e/live/street")).people.map((p) => p.userId), ["alice"]);
    // A party without a game is left alone.
    await leaveRoom(db, "elsewhere", "bob");
    assert.equal(await get("events/elsewhere/private/meet"), undefined);
  });

  test("who leaves Tipsy is out of everybody's list", async () => {
    await play("alice", "bob");
    await act("alice", { do: "find" });
    await forgetMeets(db, "e", "bob");
    assert.deepEqual(await meets(), []);
    assert.equal(await get("events/e/players/bob"), undefined);
    assert.equal((await get("events/e/private/meet")).players.bob, undefined);
  });

  test("deleting an account takes the people they met with it", async () => {
    await put({ "eventRequests/e_alice": { eventId: "e", userId: "alice", hostId: "host", status: "approved", plusOnes: 0 } });
    await play("alice", "bob");
    await act("alice", { do: "find" });
    const outside = { deleteFolder: async () => {}, deleteFiles: async () => {}, deleteLogin: async () => {} };
    await safety.deleteAccount(db, outside, "alice");
    assert.deepEqual(await meets(), []);
    // An id nobody can look up stays in "don't send Bob there again", until the room goes a day later.
    assert.deepEqual(Object.keys((await get("events/e/private/meet")).players), ["bob"]);
  });

  test("a day later nobody knows who was looking for whom, and a week later who met", async () => {
    await play("alice", "bob");
    await act("alice", { do: "find" });
    const end = Date.now();
    for (const kind of Object.keys(KEPT))
      await db.doc(`cleanups/e_${kind}`).set({ eventId: "e", kind, dueAt: Timestamp.fromMillis(end + KEPT[kind]) });
    await cleanUp(db, end + KEPT.votes);
    assert.equal(await get("events/e/private/meet"), undefined);
    assert.equal((await db.collection("events/e/players").get()).size, 0);
    assert.equal(await get("events/e/live/street"), undefined);
    assert.equal((await meets()).length, 1);
    await cleanUp(db, end + KEPT.jobs);
    assert.deepEqual(await meets(), []);
  });
});
