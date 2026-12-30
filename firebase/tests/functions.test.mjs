// What the Cloud Functions do, run against the local Firestore emulator. Run: npm run test:rules
// The triggers themselves are in functions/src/index.ts and only pass things on.
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8188";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const logic = require("../functions/lib/logic.js");
const { repair, givesAddressAway } = require("../functions/lib/repair.js");

// Its own project, so it can run next to rules.test.mjs.
initializeApp({ projectId: "demo-tipsy-functions" });
const db = getFirestore();

const hour = 3_600_000;
const inHours = (h) => Timestamp.fromMillis(Date.now() + h * hour);
const get = async (path) => (await db.doc(path).get()).data();

let pushed;
const push = async (notice) => void pushed.push(notice);
const inbox = async (userId) =>
  (await db.collection("notifications").where("userId", "==", userId).get()).docs.map((d) => d.data().type);

const person = (uid) => ({ displayName: `${uid} Surname`, handle: uid, avatarUrl: null });
const row = (eventId, uid, x = {}) => ({
  eventId,
  userId: uid,
  role: "guest",
  user: person(uid),
  plusOnes: 0,
  checkedInAt: null,
  joinedAt: Timestamp.now(),
  ...x,
});
const ask = (uid, x = {}) => ({
  eventId: "e",
  userId: uid,
  hostId: "host",
  user: person(uid),
  status: "pending",
  plusOnes: 0,
  ...x,
});
const party = (x = {}) => ({
  hostId: "host",
  coHostIds: ["carol"],
  title: "Rooftop",
  coverUrl: null,
  visibility: "public",
  status: "upcoming",
  capacity: 4,
  counts: { approved: 1, pending: 1, interested: 0, media: 0 },
  startsAt: inHours(3),
  endsAt: inHours(8),
  ...x,
});

beforeEach(async () => {
  pushed = [];
  await fetch("http://127.0.0.1:8188/emulator/v1/projects/demo-tipsy-functions/databases/(default)/documents", {
    method: "DELETE",
  });
  const put = (path, data) => db.doc(path).set(data);
  await Promise.all([
    ...["host", "alice", "bob"].map((u) =>
      put(`users/${u}`, { ...person(u), stats: { hosted: 0, attended: 0 }, settings: { pushEnabled: true } })),
    put("events/e", party()),
    put("eventMembers/e_host", row("e", "host", { role: "host" })),
    put("chats/event_e", {
      type: "event",
      name: "Rooftop",
      participantIds: ["host"],
      participants: {},
      unread: {},
      lastMessage: null,
      mutedBy: [],
    }),
    put("eventRequests/e_bob", ask("bob", { plusOnes: 1 })),
  ]);
});

const refused = (reason) => (e) => e.reason === reason;

describe("answering a request", () => {
  test("approving lets the guest and their friend in, everywhere at once", async () => {
    await logic.decide(db, "host", "e_bob", "approved");
    assert.equal((await get("eventRequests/e_bob")).status, "approved");
    assert.equal((await get("eventMembers/e_bob")).plusOnes, 1);
    assert.equal((await get("events/e")).counts.approved, 3);
    assert.deepEqual((await get("chats/event_e")).participantIds, ["host", "bob"]);
  });
  test("P2-23: answering twice changes nothing the second time", async () => {
    await logic.decide(db, "host", "e_bob", "approved");
    await logic.decide(db, "carol", "e_bob", "approved");
    assert.equal((await get("events/e")).counts.approved, 3);
  });
  test("P1-5: too many people are refused, with the places left", async () => {
    await db.doc("eventRequests/e_bob").update({ plusOnes: 5 });
    await assert.rejects(logic.decide(db, "host", "e_bob", "approved"), (e) => e.reason === "full" && e.left === 3);
    assert.equal((await get("eventRequests/e_bob")).status, "pending");
  });
  test("P1-5: two answers at the same moment can't overfill it", async () => {
    await db.doc("eventRequests/e_dan").set(ask("dan", { plusOnes: 1 }));
    const results = await Promise.allSettled([
      logic.decide(db, "host", "e_bob", "approved"),
      logic.decide(db, "carol", "e_dan", "approved"),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
    assert.equal((await get("events/e")).counts.approved, 3);
  });
  test("only the host's side answers, and only while there is a party", async () => {
    await assert.rejects(logic.decide(db, "alice", "e_bob", "approved"), refused("not-host"));
    await assert.rejects(logic.decide(db, "bob", "e_bob", "approved"), refused("not-host"));
    await assert.rejects(logic.decide(db, "host", "e_nobody", "approved"), refused("no-request"));
    await assert.rejects(logic.decide(db, "host", "e_bob", "pending"), refused("bad-request"));
    await db.doc("events/e").update({ status: "cancelled" });
    await assert.rejects(logic.decide(db, "host", "e_bob", "approved"), refused("over"));
  });
  test("the host can still let in someone they passed on, but not someone they blocked", async () => {
    await logic.decide(db, "host", "e_bob", "rejected");
    await assert.rejects(logic.decide(db, "host", "e_bob", "blocked"), refused("already-answered"));
    await logic.decide(db, "host", "e_bob", "approved");
    assert.equal((await get("eventMembers/e_bob")).plusOnes, 1);
    assert.equal((await get("events/e")).counts.approved, 3);
    await logic.decide(db, "host", "e_bob", "blocked");
    await assert.rejects(logic.decide(db, "host", "e_bob", "approved"), refused("already-answered"));
  });
  test("P2-11: a guest is removed from the list, the chat and the count", async () => {
    await logic.decide(db, "host", "e_bob", "approved");
    await assert.rejects(logic.decide(db, "host", "e_bob", "rejected"), refused("already-answered"));
    await logic.decide(db, "host", "e_bob", "blocked");
    assert.equal(await get("eventMembers/e_bob"), undefined);
    assert.equal((await get("events/e")).counts.approved, 1);
    assert.deepEqual((await get("chats/event_e")).participantIds, ["host"]);
  });
  test("host and co-host hear about a request once, even if it is delivered twice", async () => {
    const after = ask("bob");
    for (let i = 0; i < 2; i++) await logic.requestChanged(db, push, "e_bob", undefined, after, "delivery1");
    assert.deepEqual(await inbox("host"), ["newRequest"]);
    assert.deepEqual(await inbox("carol"), ["newRequest"]);
    assert.equal(pushed.length, 2);
    assert.equal((await get("events/e")).counts.pending, 1);
  });
  test("P1-4: asking again after taking it back counts and is announced again", async () => {
    await logic.requestChanged(db, push, "e_bob", ask("bob"), ask("bob", { status: "cancelled" }), "d1");
    await logic.requestChanged(db, push, "e_bob", ask("bob", { status: "cancelled" }), ask("bob"), "d2");
    assert.deepEqual(await inbox("host"), ["newRequest"]);
  });
  test("P0-4: a malformed request is ignored", async () => {
    await logic.requestChanged(db, push, "x", undefined, { eventId: 5, status: "pending" }, "d1");
    await logic.requestChanged(db, push, "x", undefined, { eventId: "e", status: "pending" }, "d2");
    await logic.requestChanged(db, push, "x", undefined, ask("bob", { eventId: "gone" }), "d3");
    assert.deepEqual(await inbox("host"), []);
  });
});

describe("the guest list", () => {
  test("P0-6: outsiders of a public party get first names, and no times or ids", async () => {
    await db.doc("eventMembers/e_alice").set(row("e", "alice"));
    await logic.memberChanged(db, undefined, row("e", "alice"));
    assert.deepEqual((await get("events/e")).guestPreview, [
      { displayName: "host", avatarUrl: null },
      { displayName: "alice", avatarUrl: null },
    ]);
  });
  test("a private party shows nobody, also after it turned private", async () => {
    await logic.refreshGuestPreview(db, "e");
    const before = await get("events/e");
    await db.doc("events/e").update({ visibility: "private" });
    await logic.eventChanged(db, push, "e", before, await get("events/e"));
    assert.deepEqual((await get("events/e")).guestPreview, []);
  });
  test("P2-26: attended goes up at check-in, not at approval", async () => {
    await db.doc("eventMembers/e_alice").set(row("e", "alice"));
    await logic.memberChanged(db, undefined, row("e", "alice"));
    assert.equal((await get("users/alice")).stats.attended, 0);
    const checkedIn = row("e", "alice", { checkedInAt: Timestamp.now() });
    await db.doc("eventMembers/e_alice").set(checkedIn);
    for (let i = 0; i < 2; i++) await logic.memberChanged(db, row("e", "alice"), checkedIn);
    assert.equal((await get("users/alice")).stats.attended, 1);
  });
  test("a party that is back tells everyone from last time, once, but not its host", async () => {
    await db.doc("eventMembers/e_alice").set(row("e", "alice"));
    const again = {
      ...party({ title: "Rooftop II" }),
      host: person("host"),
      previous: { id: "e", title: "Rooftop", startsAt: inHours(-80), albumShared: true },
    };
    await logic.hostedAgain(db, push, "e2", { ...again, visibility: "inviteOnly" });
    await logic.hostedAgain(db, push, "e3", { ...again, previous: null });
    assert.deepEqual(await inbox("alice"), []);
    for (let i = 0; i < 2; i++) await logic.hostedAgain(db, push, "e2", again);
    assert.deepEqual(await inbox("alice"), ["hostedAgain"]);
    assert.deepEqual(await inbox("host"), []);
    assert.equal(pushed.length, 1);
    assert.match(pushed[0].body, /Rooftop II.*see your album/);
  });
  test("last time's album opens to the newest three parties of the same host", async () => {
    const again = (id, x = {}) =>
      logic.hostedAgain(db, push, id, {
        ...party({ visibility: "inviteOnly" }),
        host: person("host"),
        previous: { id: "e", title: "Rooftop", startsAt: inHours(-80), albumShared: true },
        ...x,
      });
    await again("stolen", { hostId: "bob" });
    await again("kept", { previous: { id: "e", albumShared: false } });
    assert.equal((await get("events/e")).albumOpenTo, undefined);
    for (const id of ["a", "b", "b", "c", "d"]) await again(id);
    assert.deepEqual((await get("events/e")).albumOpenTo, ["d", "c", "b"]);
    await again("x", { previous: { id: "nowhere", albumShared: true } });
  });
  test("P2-26: hosted, photos and comments are counted, up and down", async () => {
    await logic.recountHosted(db, "host");
    assert.equal((await get("users/host")).stats.hosted, 1);
    await db.doc("media/m").set({ eventId: "e", commentCount: 9 });
    await db.doc("media/m/comments/c").set({ text: "hi" });
    await logic.recountMedia(db, "e");
    await logic.recountComments(db, "m");
    assert.equal((await get("events/e")).counts.media, 1);
    assert.equal((await get("media/m")).commentCount, 1);
    await db.doc("media/m").delete();
    await logic.recountMedia(db, "e");
    await logic.recountComments(db, "m"); // the photo is gone: no error, no new document
    assert.equal((await get("events/e")).counts.media, 0);
    assert.equal(await get("media/m"), undefined);
  });
});

describe("chat", () => {
  const message = (x = {}) => ({
    senderId: "host",
    sender: { displayName: "Host" },
    type: "text",
    text: "Doors open",
    createdAt: Timestamp.now(),
    ...x,
  });
  beforeEach(() => db.doc("chats/event_e").update({ participantIds: ["host", "alice", "bob"], mutedBy: ["bob"] }));

  test("others get one more unread and a push, unless they muted it", async () => {
    await logic.messageCreated(db, push, "event_e", "m1", message());
    const chat = await get("chats/event_e");
    assert.deepEqual(chat.unread, { alice: 1, bob: 1 });
    assert.equal(chat.lastMessage.text, "Doors open");
    assert.deepEqual(pushed.map((p) => p.userId), ["alice"]);
  });
  test("P2-20: messages don't fill the inbox", async () => {
    await logic.messageCreated(db, push, "event_e", "m1", message());
    assert.deepEqual(await inbox("alice"), []);
  });
  test("P2-23: the same message delivered twice counts once", async () => {
    for (let i = 0; i < 2; i++) await logic.messageCreated(db, push, "event_e", "m1", message());
    assert.equal((await get("chats/event_e")).unread.alice, 1);
    assert.equal(pushed.length, 1);
  });
  test("P1-15: a message read before the function ran isn't unread", async () => {
    const sent = message({ createdAt: Timestamp.fromMillis(Date.now() - 2000) });
    await db.doc("chats/event_e").update({ "readAt.alice": Timestamp.now(), "unread.alice": 0 });
    await logic.messageCreated(db, push, "event_e", "m1", sent);
    assert.deepEqual((await get("chats/event_e")).unread, { alice: 0, bob: 1 });
  });
  test("an older message arriving late doesn't become the preview", async () => {
    await logic.messageCreated(db, push, "event_e", "m2", message({ text: "new" }));
    await logic.messageCreated(db, push, "event_e", "m1", message({ text: "old", createdAt: inHours(-1) }));
    assert.equal((await get("chats/event_e")).lastMessage.text, "new");
  });
});

describe("the clock", () => {
  const at = (id, x) => db.doc(`events/${id}`).set(party(x));

  test("P1-1: parties start and end, and very old ones go straight to ended", async () => {
    await at("on", { startsAt: inHours(-0.1) });
    await at("done", { status: "live", startsAt: inHours(-8), endsAt: inHours(-1) });
    await at("ancient", { startsAt: inHours(-900), endsAt: inHours(-890) });
    assert.deepEqual(await logic.tick(db, push), { started: 2, ended: 1, reminded: 0 });
    const status = async (id) => (await get(`events/${id}`)).status;
    assert.deepEqual(await Promise.all(["on", "done", "ancient", "e"].map(status)), ["live", "ended", "ended", "upcoming"]);
  });
  test("P1-1: catching up on a party that began long ago tells nobody it is live", async () => {
    const change = (x) =>
      logic.eventChanged(db, push, "e", party(x), party({ ...x, status: "live" }));
    await change({ startsAt: inHours(-5) });
    assert.deepEqual(await inbox("host"), []);
    await change({ startsAt: inHours(-0.1) });
    assert.deepEqual(await inbox("host"), ["eventLive"]);
  });
  test("one reminder within the hour, sent again if the first run stopped halfway", async () => {
    await db.doc("events/e").update({ startsAt: inHours(0.5) });
    await db.doc("eventMembers/e_alice").set(row("e", "alice"));
    const broken = async (n) => {
      if (n.userId === "alice") throw new Error("no network");
      pushed.push(n);
    };
    await assert.rejects(logic.tick(db, broken));
    assert.equal((await get("events/e")).reminderSent, undefined);
    assert.equal((await logic.tick(db, push)).reminded, 1);
    assert.equal((await logic.tick(db, push)).reminded, 0);
    assert.deepEqual(await inbox("host"), ["eventReminder"]);
    assert.deepEqual(await inbox("alice"), ["eventReminder"]);
  });
  test("a start moved to later takes the party back out of live and reminds again", async () => {
    const before = party({ status: "live", startsAt: inHours(-0.1), reminderSent: true });
    const after = { ...before, startsAt: inHours(4) };
    await db.doc("events/e").set(after);
    await logic.eventChanged(db, push, "e", before, after);
    const e = await get("events/e");
    assert.deepEqual([e.status, e.reminderSent], ["upcoming", false]);
  });
});

describe("changes that have to reach copies", () => {
  test("guests hear about a new start and a new address, once each, and the host doesn't", async () => {
    await db.doc("eventMembers/e_alice").set(row("e", "alice"));
    const before = party({ startsAt: inHours(20) });
    const after = { ...before, startsAt: inHours(22) };
    await db.doc("events/e").set(after);
    await logic.eventChanged(db, push, "e", before, after);
    await logic.eventChanged(db, push, "e", before, after);
    const move = () => logic.addressChanged(db, push, "e", { address: "A 1" }, { address: "B 2" }, "change1");
    await move();
    await move();
    await logic.addressChanged(db, push, "e", { address: "B 2" }, { address: "B 2" }, "change2");
    assert.deepEqual(await inbox("alice"), ["eventUpdated", "eventUpdated"]);
    assert.deepEqual(await inbox("host"), []);
  });
  test("news someone switched off isn't pushed, an answer always is", () => {
    assert.equal(logic.wanted("mediaLike", ["memories"]), false);
    assert.equal(logic.wanted("mediaLike", ["friends"]), true);
    assert.equal(logic.wanted("mediaLike", undefined), true);
    assert.equal(logic.wanted("requestApproved", ["hosting", "going", "friends", "memories", "nearby"]), true);
  });
  test("P2-12: cancelling tells guests and people still waiting, and closes their requests", async () => {
    await db.doc("eventMembers/e_alice").set(row("e", "alice"));
    const change = () => logic.eventChanged(db, push, "e", party(), party({ status: "cancelled" }));
    await change();
    await change();
    for (const u of ["alice", "bob"]) assert.deepEqual(await inbox(u), ["eventCancelled"]);
    assert.deepEqual(await inbox("host"), []);
    assert.equal((await get("eventRequests/e_bob")).status, "cancelled");
  });
  test("P2-12, P2-33: when it ends, requests close and live reactions go", async () => {
    await db.collection("events/e/reactions").add({ emoji: "🔥" });
    await logic.eventChanged(db, push, "e", party({ status: "live" }), party({ status: "ended" }));
    assert.equal((await get("eventRequests/e_bob")).status, "cancelled");
    assert.equal((await db.collection("events/e/reactions").get()).size, 0);
  });
  test("P2-27: a renamed party renames its chat", async () => {
    await logic.eventChanged(db, push, "e", party(), party({ title: "Basement", coverUrl: "https://x/y.jpg" }));
    const chat = await get("chats/event_e");
    assert.deepEqual([chat.name, chat.photoUrl], ["Basement", "https://x/y.jpg"]);
  });
  test("P2-27: a new name and photo reach parties, guest lists, chats and friends", async () => {
    await db.doc("friends/bob_host").set({ userIds: ["bob", "host"], users: { bob: person("bob"), host: person("host") } });
    const before = await get("users/host");
    const after = { ...before, displayName: "New", avatarUrl: "https://x/me.jpg" };
    await logic.userChanged(db, "host", before, after);
    const face = { displayName: "New", avatarUrl: "https://x/me.jpg" };
    assert.deepEqual((await get("events/e")).host, { ...face, handle: "host" });
    assert.deepEqual((await get("eventMembers/e_host")).user, { ...face, handle: "host" });
    assert.deepEqual((await get("chats/event_e")).participants.host, face);
    const friends = await get("friends/bob_host");
    assert.equal(friends.users.host.displayName, "New");
    assert.equal(friends.users.bob.displayName, "bob Surname");
  });
  test("P1-28: a deleted photo or story leads to its files", () => {
    assert.ok(logic.filesOfMedia("m", { eventId: "e" }).includes("media/e/m.mp4"));
    assert.ok(logic.filesOfStory("s", { ownerId: "bob" }).includes("stories/bob/s.jpg"));
  });
});

describe("repairing old data", () => {
  const exact = { latitude: 37.9636, longitude: 23.7236 };
  // What the app wrote before: a fixed distance, in a direction anyone could work out.
  const old = (() => {
    const degrees = (600 * 0.45) / 111_320;
    return {
      latitude: exact.latitude + Math.sin(2) * degrees,
      longitude: exact.longitude + (Math.cos(2) * degrees) / Math.cos((exact.latitude * Math.PI) / 180),
      radiusM: 600,
      areaLabel: "Koukaki",
    };
  })();
  const add = async (id, x) => {
    await db.doc(`events/${id}`).set(party({ location: { approx: old, city: "Athens" }, ...x }));
    await db.doc(`events/${id}/private/location`).set({ exact, address: "Dimitrakopoulou 88" });
  };

  beforeEach(async () => {
    await add("open", { description: "Bring snacks" });
    await add("closed", { visibility: "private", description: "Code 2580", rules: ["Shoes off"] });
    await db.doc("events/junk").set({ title: "?" });
    await db.doc("users/ann").set({ handle: "ann", stats: {} });
    await db.doc("users/bob").set({ handle: "taken", stats: {} });
    await db.doc("handles/taken").set({ userId: "zed" });
    await db.doc("chats/dm_ann_bob").set({ type: "dm", participantIds: ["ann", "bob"] });
    await db.doc("chats/dm_ann_zed").set({ type: "dm", participantIds: ["ann", "mallory"] });
  });

  test("says what is wrong and changes nothing unless told to", async () => {
    const before = await get("events/closed");
    const report = await repair(db, false);
    assert.deepEqual(report.points.sort(), ["closed", "open"]);
    assert.deepEqual(report.details, ["closed"]);
    assert.deepEqual(report.handles.sort(), ["alice", "ann", "host"]);
    assert.equal(report.handlesTaken.length, 1);
    assert.deepEqual(report.chats, ["dm_ann_zed"]);
    assert.deepEqual(report.broken.sort(), ["events/e", "events/junk"]);
    assert.deepEqual(await get("events/closed"), before);
    assert.equal(await get("handles/ann"), undefined);
  });

  test("moves the point and the plan, reserves names, and is done after one run", async () => {
    await repair(db, true);
    const closed = await get("events/closed");
    assert.equal(givesAddressAway(exact, closed.location.approx), false);
    assert.equal(closed.location.approx.areaLabel, "Koukaki");
    assert.equal(closed.description, "");
    assert.deepEqual((await get("events/closed/private/details")).rules, ["Shoes off"]);
    assert.equal((await get("events/open")).description, "Bring snacks");
    assert.equal((await get("handles/ann")).userId, "ann");
    assert.equal((await get("handles/taken")).userId, "zed");

    const again = await repair(db, true);
    assert.deepEqual([again.points, again.details, again.handles], [[], [], []]);
    assert.deepEqual(await get("events/closed"), closed);
    assert.equal((await get("events/closed/private/details")).description, "Code 2580");
  });
});
