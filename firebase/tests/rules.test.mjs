// Who may read and write what, checked against local emulators. Run: npm run test:rules
//
// `hole("P0-1", ...)` says how it should be, but isn't yet: a known problem in
// docs/renewal/ISSUES.md. Once the rules fix it, the run fails until you turn it into `test(...)`.
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  addDoc,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  setLogLevel,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { getBytes, ref, uploadBytes } from "firebase/storage";

const rules = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const hole = (issue, name, fn) =>
  test(`STILL OPEN ${issue}: ${name}`, async () => {
    const stillOpen = await fn().then(() => false, (e) => /Expected request to fail/.test(e.message) || Promise.reject(e));
    assert.ok(stillOpen, `${issue} is fixed here. Change hole("${issue}", ...) to test(...).`);
  });
const hour = 3_600_000;
const inHours = (h) => Timestamp.fromMillis(Date.now() + h * hour);

// Every refusal is logged otherwise, and most tests are about refusals.
setLogLevel("silent");

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-tipsy",
    firestore: { host: "127.0.0.1", port: 8188, rules: rules("firestore.rules") },
    storage: { host: "127.0.0.1", port: 9299, rules: rules("storage.rules") },
  });
});
after(() => env?.cleanup());

const db = (uid) => env.authenticatedContext(uid).firestore();
const files = (uid) => env.authenticatedContext(uid).storage();
const signedOut = () => env.unauthenticatedContext().firestore();

const profile = (handle, x = {}) => ({
  handle,
  displayName: handle,
  age: 22,
  avatarUrl: null,
  isVerified: false,
  fcmTokens: [`token-${handle}`],
  lastLocation: { latitude: 37.98, longitude: 23.72 },
  stats: { hosted: 0, attended: 0, followers: 0, rating: 0 },
  ...x,
});
const party = (hostId, x = {}) => ({
  hostId,
  coHostIds: [],
  title: "Rooftop",
  visibility: "public",
  status: "upcoming",
  capacity: 10,
  counts: { approved: 1, pending: 0 },
  startsAt: inHours(3),
  endsAt: inHours(8),
  location: { approx: { latitude: 37.98, longitude: 23.72, radiusM: 600 }, city: "Athens" },
  isFeatured: false,
  ...x,
});
const address = { exact: { latitude: 37.98, longitude: 23.72 }, address: "Hidden 1" };
const hostRow = (eventId, uid) => ({ eventId, userId: uid, role: "host", checkedInAt: null });
const request = (eventId, uid, x = {}) => ({
  eventId,
  userId: uid,
  hostId: "host",
  status: "pending",
  plusOnes: 0,
  ...x,
});
const chat = (x) => ({ participantIds: [], unread: {}, typing: {}, mutedBy: [], ...x });
const message = (uid, x = {}) => ({
  senderId: uid,
  sender: { displayName: uid },
  type: "text",
  text: "hi",
  createdAt: serverTimestamp(),
  ...x,
});
const photo = (uid) => [
  new Uint8Array([1, 2]),
  { contentType: "image/jpeg", customMetadata: { ownerId: uid } },
];

// The party `rooftop`: host, co-host carol, guest alice. Bob has asked, mallory is a stranger.
beforeEach(async () => {
  await Promise.all([env.clearFirestore(), env.clearStorage()]);
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore();
    const b = writeBatch(d);
    const put = (path, data) => b.set(doc(d, path), data);
    for (const u of ["host", "carol", "alice", "bob", "mallory"]) put(`users/${u}`, profile(u));
    put("handles/alice", { userId: "alice" });
    put("events/rooftop", party("host", { coHostIds: ["carol"] }));
    put("events/rooftop/private/location", address);
    put("events/secret", party("host", { visibility: "inviteOnly" }));
    put("eventMembers/rooftop_host", hostRow("rooftop", "host"));
    put("eventMembers/rooftop_alice", { ...hostRow("rooftop", "alice"), role: "guest" });
    put("eventMembers/secret_alice", { ...hostRow("secret", "alice"), role: "guest" });
    put("eventRequests/rooftop_bob", request("rooftop", "bob"));
    put("events/rooftop/polls/song", {
      question: "Next song?",
      createdBy: "host",
      options: [
        { id: "a", label: "A", votes: 1 },
        { id: "b", label: "B", votes: 0 },
      ],
      votedBy: { host: "a" },
    });
    put("chats/event_rooftop", chat({ type: "event", eventId: "rooftop", participantIds: ["host", "alice"] }));
    put("chats/event_rooftop/messages/hello", message("host", { reactions: {}, readBy: [] }));
    put("media/pic", { eventId: "rooftop", ownerId: "alice", likedBy: [], likeCount: 0, commentCount: 0 });
    put("media/pic/comments/c1", { userId: "alice", text: "private party talk" });
    put("stories/s1", { ownerId: "alice", url: "x", viewedBy: ["bob"], expiresAt: inHours(5) });
    put("friends/alice_bob", { userIds: ["alice", "bob"], requestedBy: "alice", status: "pending" });
    put("notifications/n1", { userId: "alice", type: "eventLive", read: false });
    await b.commit();
    await uploadBytes(ref(c.storage(), "media/rooftop/pic.jpg"), ...photo("alice"));
    await uploadBytes(ref(c.storage(), "chatMedia/dm_alice_bob/1.jpg"), ...photo("alice"));
  });
});

describe("the hidden address", () => {
  const read = (uid) => getDoc(doc(db(uid), "events/rooftop/private/location"));

  test("host, co-host and approved guests read it", async () => {
    for (const uid of ["host", "carol", "alice"]) await assertSucceeds(read(uid));
  });
  test("someone who only asked, or a stranger, doesn't", async () => {
    for (const uid of ["bob", "mallory"]) await assertFails(read(uid));
  });
  test("a guest can't change it", () =>
    assertFails(updateDoc(doc(db("alice"), "events/rooftop/private/location"), { address: "x" })));
  test("it can't be put on the public party", async () => {
    const bad = party("host", { location: { ...party("host").location, address: "Hidden 1" } });
    await assertFails(setDoc(doc(db("host"), "events/new"), bad));
    await assertFails(updateDoc(doc(db("host"), "events/rooftop"), { "location.exact": address.exact }));
  });
});

describe("parties", () => {
  /** What the app writes when a host publishes. */
  const publish = (uid, id, event = party(uid)) => {
    const d = db(uid);
    const b = writeBatch(d);
    b.set(doc(d, "events", id), event);
    b.set(doc(d, "events", id, "private/location"), address);
    b.set(doc(d, "eventMembers", `${id}_${uid}`), hostRow(id, uid));
    b.set(doc(d, "chats", `event_${id}`), chat({ type: "event", eventId: id, participantIds: [uid] }));
    return b.commit();
  };

  test("anyone signed in publishes one of their own", () => assertSucceeds(publish("bob", "new")));
  test("but not in someone else's name", () => assertFails(publish("mallory", "new", party("host"))));
  test("nobody signed out sees parties", () => assertFails(getDoc(doc(signedOut(), "events/rooftop"))));
  test("an invite-only party is seen by its guests only", async () => {
    await assertSucceeds(getDoc(doc(db("alice"), "events/secret")));
    await assertFails(getDoc(doc(db("mallory"), "events/secret")));
  });
  test("host and co-host edit, guests don't", async () => {
    for (const uid of ["host", "carol"])
      await assertSucceeds(updateDoc(doc(db(uid), "events/rooftop"), { title: uid }));
    await assertFails(updateDoc(doc(db("alice"), "events/rooftop"), { title: "x" }));
  });
  test("not even the host changes the counters or deletes the party", async () => {
    await assertFails(updateDoc(doc(db("host"), "events/rooftop"), { "counts.approved": 99 }));
    await assertFails(deleteDoc(doc(db("host"), "events/rooftop")));
  });
  hole("P1-26", "a new party can't start out featured or with made-up counters", () =>
    assertFails(publish("mallory", "new", party("mallory", { isFeatured: true, counts: { approved: 999, pending: 0 } }))));
});

describe("requests and guests", () => {
  test("a guest asks and takes it back", async () => {
    const mine = doc(db("mallory"), "eventRequests/rooftop_mallory");
    await assertSucceeds(setDoc(mine, request("rooftop", "mallory")));
    await assertSucceeds(updateDoc(mine, { status: "cancelled" }));
  });
  test("nobody asks for someone else, for six friends, or already approved", async () => {
    const d = db("mallory");
    await assertFails(setDoc(doc(d, "eventRequests/rooftop_carol"), request("rooftop", "carol")));
    const mine = doc(d, "eventRequests/rooftop_mallory");
    await assertFails(setDoc(mine, request("rooftop", "mallory", { plusOnes: 6 })));
    await assertFails(setDoc(mine, request("rooftop", "mallory", { status: "approved" })));
  });
  test("only the host's side decides", async () => {
    const decide = (uid) => updateDoc(doc(db(uid), "eventRequests/rooftop_bob"), { status: "approved" });
    for (const uid of ["bob", "alice", "mallory"]) await assertFails(decide(uid));
    for (const uid of ["host", "carol"]) await assertSucceeds(decide(uid));
  });
  test("the host lists the requests, a stranger can't", async () => {
    const list = (uid) =>
      getDocs(query(collection(db(uid), "eventRequests"), where("eventId", "==", "rooftop"), where("hostId", "==", "host")));
    await assertSucceeds(list("host"));
    await assertFails(list("mallory"));
  });
  test("nobody puts themselves on the guest list", async () => {
    const row = doc(db("mallory"), "eventMembers/rooftop_mallory");
    await assertFails(setDoc(row, { ...hostRow("rooftop", "mallory"), role: "guest" }));
    await assertFails(setDoc(row, hostRow("rooftop", "mallory")));
  });
  test("a guest checks in, and changes nothing else", async () => {
    const row = doc(db("alice"), "eventMembers/rooftop_alice");
    await assertSucceeds(updateDoc(row, { checkedInAt: serverTimestamp() }));
    await assertFails(updateDoc(row, { role: "host" }));
    await assertFails(updateDoc(doc(db("bob"), "eventMembers/rooftop_alice"), { checkedInAt: null }));
  });
  hole("P0-6", "a stranger can't list the parties someone goes to", () =>
    assertFails(getDocs(query(collection(db("mallory"), "eventMembers"), where("userId", "==", "alice")))));
});

describe("the night", () => {
  const vote = { options: [{ id: "a", label: "A", votes: 1 }, { id: "b", label: "B", votes: 1 }], "votedBy.alice": "b" };

  test("guests vote and react, strangers don't", async () => {
    const act = async (uid, check) => {
      await check(updateDoc(doc(db(uid), "events/rooftop/polls/song"), vote));
      await check(addDoc(collection(db(uid), "events/rooftop/reactions"), { userId: uid, emoji: "🔥" }));
    };
    await act("alice", assertSucceeds);
    await act("mallory", assertFails);
  });
  test("only the host's side announces", async () => {
    const announce = (uid) =>
      addDoc(collection(db(uid), "events/rooftop/announcements"), { hostId: uid, text: "Pizza!" });
    for (const uid of ["host", "carol"]) await assertSucceeds(announce(uid));
    for (const uid of ["alice", "mallory"]) await assertFails(announce(uid));
  });
  hole("P2-46", "a guest can't rewrite the question or other people's votes", () =>
    assertFails(updateDoc(doc(db("alice"), "events/rooftop/polls/song"), { question: "x", votedBy: { bob: "a" } })));
});

describe("chats", () => {
  const dm = (ids) => chat({ type: "dm", participantIds: ids });

  test("people in a chat read and write it, others don't", async () => {
    const use = async (uid, check) => {
      const messages = collection(db(uid), "chats/event_rooftop/messages");
      await check(getDocs(messages));
      await check(addDoc(messages, message(uid)));
    };
    await use("alice", assertSucceeds);
    await use("mallory", assertFails);
  });
  test("nobody writes as someone else, or edits another's words", async () => {
    await assertFails(addDoc(collection(db("alice"), "chats/event_rooftop/messages"), message("host")));
    const hello = doc(db("alice"), "chats/event_rooftop/messages/hello");
    await assertSucceeds(updateDoc(hello, { reactions: { "🔥": ["alice"] } }));
    await assertFails(updateDoc(hello, { text: "x" }));
    await assertFails(deleteDoc(hello));
  });
  test("two people start a chat: neither exists yet, then both can open it", async () => {
    await assertSucceeds(getDoc(doc(db("bob"), "chats/dm_alice_bob")));
    await assertSucceeds(setDoc(doc(db("bob"), "chats/dm_alice_bob"), dm(["alice", "bob"])));
    await assertSucceeds(getDoc(doc(db("alice"), "chats/dm_alice_bob")));
    await assertFails(getDoc(doc(db("mallory"), "chats/dm_alice_bob")));
  });
  test("nobody joins a chat by adding themselves", () =>
    assertFails(updateDoc(doc(db("mallory"), "chats/event_rooftop"), { participantIds: ["mallory"] })));
  hole("P0-5", "a stranger can't sit in the place of a chat between two others", () =>
    assertFails(setDoc(doc(db("mallory"), "chats/dm_alice_bob"), dm(["alice", "mallory"]))));
  hole("P0-4", "a chat without its counters can't be created", () =>
    assertFails(setDoc(doc(db("mallory"), "chats/bad"), { type: "dm", participantIds: ["mallory", "alice"] })));
});

describe("photos and stories", () => {
  test("the media wall is for the party's guests", async () => {
    const use = async (uid, check) => {
      await check(getDoc(doc(db(uid), "media/pic")));
      await check(updateDoc(doc(db(uid), "media/pic"), { likedBy: [uid], likeCount: 1 }));
      await check(addDoc(collection(db(uid), "media"), { eventId: "rooftop", ownerId: uid, likedBy: [], likeCount: 0 }));
    };
    await use("alice", assertSucceeds);
    await use("mallory", assertFails);
  });
  test("owner and host delete a photo, other people don't", async () => {
    await assertFails(deleteDoc(doc(db("bob"), "media/pic")));
    await assertSucceeds(deleteDoc(doc(db("host"), "media/pic")));
  });
  test("a story is posted by its owner and lasts a day at most", async () => {
    const post = (uid, x) =>
      addDoc(collection(db(uid), "stories"), { ownerId: uid, viewedBy: [], expiresAt: inHours(23), ...x });
    await assertSucceeds(post("bob"));
    await assertFails(post("bob", { ownerId: "alice" }));
    await assertFails(post("bob", { expiresAt: inHours(48) }));
  });
  test("files: signed-out people get nothing, and nobody uploads as someone else", async () => {
    await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), "media/rooftop/pic.jpg")));
    await assertSucceeds(uploadBytes(ref(files("alice"), "media/rooftop/new.jpg"), ...photo("alice")));
    await assertFails(uploadBytes(ref(files("alice"), "media/rooftop/new2.jpg"), ...photo("bob")));
    await assertFails(uploadBytes(ref(files("mallory"), "users/alice/avatar.jpg"), ...photo("mallory")));
  });
  hole("P0-2", "a stranger can't download party photos or chat photos", async () => {
    await assertFails(getBytes(ref(files("mallory"), "media/rooftop/pic.jpg")));
    await assertFails(getBytes(ref(files("mallory"), "chatMedia/dm_alice_bob/1.jpg")));
  });
  hole("P0-3", "a stranger can't replace someone's photo", () =>
    assertFails(uploadBytes(ref(files("mallory"), "media/rooftop/pic.jpg"), ...photo("mallory"))));
  hole("P1-20", "a stranger can't read comments on party photos", async () => {
    await assertFails(getDocs(collection(db("mallory"), "media/pic/comments")));
    await assertFails(getDocs(collectionGroup(db("mallory"), "comments")));
  });
});

describe("people", () => {
  test("you create and edit your own profile only", async () => {
    await assertSucceeds(setDoc(doc(db("eve"), "users/eve"), profile("eve")));
    await assertSucceeds(updateDoc(doc(db("alice"), "users/alice"), { displayName: "Al" }));
    await assertFails(updateDoc(doc(db("mallory"), "users/alice"), { displayName: "x" }));
  });
  test("nobody verifies themselves or edits their numbers", async () => {
    const me = doc(db("alice"), "users/alice");
    await assertFails(updateDoc(me, { isVerified: true }));
    await assertFails(updateDoc(me, { "stats.hosted": 50 }));
    await assertFails(setDoc(doc(db("eve"), "users/eve"), profile("eve", { isVerified: true })));
  });
  test("a taken handle stays taken", () =>
    assertFails(setDoc(doc(db("mallory"), "handles/alice"), { userId: "mallory" })));
  test("only the person asked accepts a friend request", async () => {
    const accept = (uid) => updateDoc(doc(db(uid), "friends/alice_bob"), { status: "accepted" });
    await assertFails(accept("alice"));
    await assertFails(accept("mallory"));
    await assertSucceeds(accept("bob"));
  });
  test("notifications are yours, and only the server makes them", async () => {
    await assertSucceeds(updateDoc(doc(db("alice"), "notifications/n1"), { read: true }));
    await assertFails(getDoc(doc(db("bob"), "notifications/n1")));
    await assertFails(addDoc(collection(db("bob"), "notifications"), { userId: "alice", read: false }));
  });
  test("reports can be sent and never read back", async () => {
    await assertSucceeds(addDoc(collection(db("alice"), "reports"), { reporterId: "alice", reason: "spam" }));
    await assertFails(getDocs(collection(db("alice"), "reports")));
  });
  hole("P2-43", "someone's position and push tokens aren't readable by everyone", () =>
    assertFails(getDoc(doc(db("mallory"), "users/alice"))));
});
