// One test for each problem the audit of round 16 found on the server: docs/renewal/AUDIT-16.md.
// Run: npm run test:rules -- audit
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { load, start } from "./functions.fixtures.mjs";

const { db, push, pushed, inbox, Timestamp, inHours, get, person, row, ask, party, refused } = start("demo-tipsy-audit");
const logic = load("logic");
const safety = load("safety");
const guests = load("guests");
const invites = load("invites");
const night = load("night");

const put = (docs) => Promise.all(Object.entries(docs).map(([path, data]) => db.doc(path).set(data, { merge: true })));
const birthday = { birthDate: Timestamp.fromMillis(Date.now() - 25 * 365.25 * 86_400_000) };

beforeEach(() => put({ "users/alice/private/account": birthday, "users/bob/private/account": birthday }));

describe("what the audit found", () => {
  test("the owner of a photo hears about a comment: once, not their own, not from who they blocked", async () => {
    await put({ "media/m": { ownerId: "alice", eventId: "e", thumbUrl: "t.jpg", commentCount: 0 } });
    const say = (id, userId) => {
      const comment = { userId, text: "What a night", user: { displayName: `${userId} Surname` } };
      return db.doc(`media/m/comments/${id}`).set(comment).then(() => logic.commentWritten(db, push, "m", id, undefined, comment));
    };
    await say("c1", "bob");
    await logic.commentWritten(db, push, "m", "c1", undefined, { userId: "bob", text: "What a night" });
    await say("c2", "alice");
    assert.deepEqual(await inbox("alice"), ["mediaComment"]);
    await put({ "blocks/alice_host": { byId: "alice", userId: "host" } });
    await say("c3", "host");
    assert.deepEqual(await inbox("alice"), ["mediaComment"]);
    assert.equal((await get("media/m")).commentCount, 3);
  });

  test("nobody can flood the map: the eleventh party in a day disappears", async () => {
    const at = (i) => ({ ...party({ hostId: "bob" }), createdAt: Timestamp.fromMillis(Date.now() - i * 60_000) });
    for (let i = 0; i < 10; i++) await put({ [`events/p${i}`]: at(i) });
    assert.equal(await safety.partyCreated(db, "p0", at(0)), false);
    await put({ "events/p10": at(0), "events/p10/private/location": { address: "x" }, "eventMembers/p10_bob": row("p10", "bob") });
    assert.equal(await safety.partyCreated(db, "p10", at(0)), true);
    for (const path of ["events/p10", "events/p10/private/location", "eventMembers/p10_bob"]) assert.equal(await get(path), undefined);
    // Somebody else's parties, and those from last week, don't count.
    assert.equal(await safety.partyCreated(db, "e", await get("events/e")), false);
  });

  test("ask, take back, ask again: the host hears it once a day", async () => {
    for (let i = 0; i < 4; i++) await logic.requestChanged(db, push, "e_bob", ask("bob", { status: "cancelled" }), ask("bob"), `delivery${i}`);
    assert.deepEqual(await inbox("host"), ["newRequest"]);
    assert.deepEqual(await inbox("carol"), ["newRequest"]);
  });

  test("friends' codes don't use up the host's", async () => {
    for (let i = 0; i < 50; i++) await put({ [`invites/F${i}`]: { eventId: "e", kind: "plusOne", fromId: "alice" } });
    assert.ok((await invites.createInvite(db, "host", { eventId: "e" })).code);
    // And one guest can't make codes without end.
    await put({ "eventRequests/e_alice": ask("alice", { status: "approved", plusOnes: 1, guests: [{ id: "g0", name: "Zoe", status: "with" }] }) });
    await assert.rejects(invites.setPlusOne(db, "alice", { eventId: "e", guestId: "g0", status: "keySent" }), refused("too-many-invites"));
  });

  describe("a friend's code", () => {
    const friend = (code, more = {}) =>
      put({
        "eventRequests/e_alice": ask("alice", { status: "approved", plusOnes: 1, guests: [{ id: "g0", name: "Zoe", status: "keySent", code }] }),
        "eventMembers/e_alice": row("e", "alice", { plusOnes: 1 }),
        "invites/OLDCDE": { eventId: "e", kind: "plusOne", fromId: "alice", fromName: "Alice", guestId: "g0", maxUses: 1, usedBy: [], closed: false, ...more },
      });
    test("from an earlier time on the list doesn't open anything", async () => {
      await friend("NEWCDE");
      await assert.rejects(invites.takeKey(db, "bob", "OLDCDE"), refused("closed"));
      await friend("OLDCDE");
      assert.equal((await invites.takeKey(db, "bob", "OLDCDE")).status, "approved");
    });
    test("doesn't undo the host's no", async () => {
      await friend("OLDCDE");
      await put({ "eventRequests/e_bob": ask("bob", { status: "rejected" }) });
      await assert.rejects(invites.takeKey(db, "bob", "OLDCDE"), refused("closed"));
    });
  });

  test("a start that is moved back and forth is news every time", async () => {
    await put({ "eventMembers/e_bob": row("e", "bob") });
    const e = await get("events/e");
    const at = (h, moved) => ({ ...e, startsAt: inHours(h), updatedAt: Timestamp.fromMillis(moved) });
    const [five, six] = [at(5, 1000), at(6, 2000)];
    await logic.eventChanged(db, push, "e", e, five);
    await logic.eventChanged(db, push, "e", five, six);
    await logic.eventChanged(db, push, "e", six, { ...five, updatedAt: Timestamp.fromMillis(3000) });
    assert.equal((await inbox("bob")).length, 3);
  });

  test("closing early brings the thank-yous the same morning, and never later", async () => {
    const e = party({ startsAt: inHours(-3), endsAt: Timestamp.now(), timezone: "Europe/Athens" });
    await put({ "farewells/e_bob": { eventId: "e", userId: "bob", deliverAt: inHours(60) }, "farewells/e_alice": { eventId: "e", userId: "alice", deliverAt: inHours(-1) } });
    await night.hurryFarewells(db, "e", e);
    assert.equal((await get("farewells/e_bob")).deliverAt.toMillis(), night.morningAfter(e.endsAt.toMillis(), e.timezone));
    assert.ok((await get("farewells/e_alice")).deliverAt.toMillis() < Date.now());
  });

  test("somebody who blocked the host after a no isn't put on the list", async () => {
    await put({ "eventRequests/e_bob": ask("bob", { status: "rejected" }), "blocks/bob_host": { byId: "bob", userId: "host" } });
    await assert.rejects(guests.decide(db, "host", "e_bob", "approved"), refused("no-request"));
    assert.equal(await get("eventMembers/e_bob"), undefined);
  });

  test("the door buzzes again for who left and came back", async () => {
    await put({ "eventMembers/e_bob": row("e", "bob") });
    const [first, second] = [-2, -1].map((h) => ({ status: "waiting", count: 1, at: inHours(h) }));
    await night.ringChanged(db, push, "e", "bob", undefined, first);
    const before = pushed.length;
    await night.ringChanged(db, push, "e", "bob", undefined, first);
    assert.equal(pushed.length, before);
    await night.ringChanged(db, push, "e", "bob", undefined, second);
    assert.ok(pushed.length > before);
  });

  test("a ring left over from the night checks nobody in the day after", async () => {
    const taken = { status: "taken", count: 1, at: inHours(-5) };
    const open = () => night.ringChanged(db, push, "e", "bob", taken, { ...taken, status: "in" });
    await put({ "eventMembers/e_bob": row("e", "bob"), "events/e": { status: "ended", endsAt: inHours(-2) } });
    await open();
    assert.equal((await get("eventMembers/e_bob")).checkedInAt, null);
    await put({ "events/e": { status: "live", endsAt: inHours(2) } });
    await open();
    assert.ok((await get("eventMembers/e_bob")).checkedInAt);
  });
});
