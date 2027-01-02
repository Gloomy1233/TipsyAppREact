// Who may read and write what, checked against local emulators. Run: npm run test:rules
//
// Known a problem the rules don't solve yet? Add `hole("P0-1", ...)` that says how it
// should be. Once the rules fix it, the run fails until you turn it into `test(...)`.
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
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  setLogLevel,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { deleteObject, getBytes, listAll, ref, uploadBytes } from "firebase/storage";

const rules = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
// eslint-disable-next-line no-unused-vars -- for the next known problem
const hole = (issue, name, fn) =>
  test(`STILL OPEN ${issue}: ${name}`, async () => {
    const stillOpen = await fn().then(() => false, (e) => /Expected request to fail/.test(e.message) || Promise.reject(e));
    assert.ok(stillOpen, `${issue} is fixed here. Change hole("${issue}", ...) to test(...).`);
  });
const hour = 3_600_000;
const inHours = (h) => Timestamp.fromMillis(Date.now() + h * hour);
const now = serverTimestamp;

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
const at = (uid, path) => doc(db(uid), path);

// -- the documents, exactly as the app writes them -------------------------------

const profile = (handle, x = {}) => ({
  handle,
  displayName: handle,
  bio: "",
  avatarUrl: null,
  coverUrl: null,
  role: "both",
  age: null,
  interests: [],
  socialLinks: {},
  isVerified: false,
  stats: { hosted: 0, attended: 0, followers: 0, following: 0, rating: 0, ratingCount: 0 },
  settings: { discoverable: true, showDistance: true, allowFriendRequests: true, pushEnabled: true },
  createdAt: now(),
  updatedAt: now(),
  ...x,
});
const face = (uid) => ({ displayName: uid, avatarUrl: null });
const person = (uid) => ({ ...face(uid), handle: uid });
const place = {
  approx: { latitude: 37.98, longitude: 23.72, radiusM: 600, areaLabel: "Center" },
  city: "Athens",
  hiddenUntilApproved: true,
};
const party = (hostId, x = {}) => ({
  hostId,
  host: { ...person(hostId), isVerified: false, rating: 0 },
  title: "Rooftop",
  description: "Sunset",
  category: "rooftop",
  coverUrl: null,
  gallery: [],
  startsAt: inHours(3),
  endsAt: inHours(8),
  timezone: "Europe/Athens",
  capacity: 10,
  counts: { approved: 1, pending: 0, interested: 0, media: 0 },
  minAge: null,
  maxAge: null,
  rules: [],
  amenities: ["dj"],
  music: ["house"],
  playlistUrl: null,
  dressCode: null,
  entry: { type: "free", price: null, currency: "EUR" },
  visibility: "public",
  status: "upcoming",
  location: place,
  coHostIds: [],
  tags: [],
  isFeatured: false,
  createdAt: now(),
  updatedAt: now(),
  ...x,
});
const address = { exact: { latitude: 37.98, longitude: 23.72 }, address: "Hidden 1", postalCode: null };
const details = { description: "Bring towels", rules: ["No shoes"], playlistUrl: null, dressCode: null };
const row = (eventId, uid, role = "guest") => ({
  eventId,
  userId: uid,
  role,
  user: person(uid),
  checkedInAt: null,
  joinedAt: now(),
});
const request = (eventId, uid, x = {}) => ({
  eventId,
  userId: uid,
  user: { ...person(uid), age: null, attended: 0 },
  hostId: "host",
  status: "pending",
  message: null,
  plusOnes: 0,
  answeredAt: null,
  createdAt: now(),
  ...x,
});
const chat = (ids, x = {}) => ({
  type: "dm",
  eventId: null,
  name: null,
  photoUrl: null,
  participantIds: ids,
  participants: Object.fromEntries(ids.map((id) => [id, face(id)])),
  lastMessage: null,
  unread: {},
  readAt: {},
  typing: {},
  mutedBy: [],
  createdAt: now(),
  updatedAt: now(),
  ...x,
});
const partyChat = (eventId, ids, x = {}) =>
  chat(ids, { type: "event", eventId, name: "Rooftop", ...x });
const message = (uid, x = {}) => ({
  chatId: "event_rooftop",
  senderId: uid,
  sender: face(uid),
  type: "text",
  text: "hi",
  mediaUrl: null,
  mediaAspectRatio: null,
  replyTo: null,
  reactions: {},
  createdAt: now(),
  ...x,
});
const mediaRow = (uid, x = {}) => ({
  eventId: "rooftop",
  ownerId: uid,
  owner: person(uid),
  kind: "photo",
  url: "https://example.com/x.jpg",
  thumbUrl: null,
  aspectRatio: 1,
  caption: null,
  likeCount: 0,
  commentCount: 0,
  likedBy: [],
  createdAt: now(),
  ...x,
});
const comment = (uid, x = {}) => ({
  mediaId: "pic",
  userId: uid,
  user: face(uid),
  text: "private party talk",
  createdAt: now(),
  ...x,
});
const story = (uid, x = {}) => ({
  ownerId: uid,
  owner: person(uid),
  eventId: null,
  eventTitle: null,
  kind: "photo",
  url: "https://example.com/s.jpg",
  expiresAt: inHours(23.9),
  viewedBy: [],
  createdAt: now(),
  ...x,
});
const friendship = (from, to, x = {}) => {
  const ids = [from, to].sort();
  return {
    userIds: ids,
    requestedBy: from,
    status: "pending",
    users: { [from]: person(from), [to]: person(to) },
    createdAt: now(),
    acceptedAt: null,
    ...x,
  };
};
const photo = (uid) => [
  new Uint8Array([1, 2]),
  { contentType: "image/jpeg", customMetadata: { ownerId: uid } },
];

// The party `rooftop`: host, co-host carol, guest alice. Bob has asked, mallory is a stranger.
// `tonight` is on right now, `over` ended three days ago, `closed` is private with an open address.
beforeEach(async () => {
  await Promise.all([env.clearFirestore(), env.clearStorage()]);
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore();
    const b = writeBatch(d);
    const put = (path, data) => b.set(doc(d, path), data);
    for (const u of ["host", "carol", "alice", "bob", "mallory"]) {
      put(`users/${u}`, profile(u));
      put(`handles/${u}`, { userId: u });
    }
    put("users/carol/private/account", { birthDate: Timestamp.fromDate(new Date("1995-05-05")) });
    put("events/rooftop", party("host", { coHostIds: ["carol"], counts: { approved: 2, pending: 1, interested: 0, media: 1 } }));
    put("events/rooftop/private/location", address);
    put("events/rooftop/private/details", details);
    put("events/secret", party("host", { visibility: "inviteOnly" }));
    put("events/tonight", party("host", { status: "live", startsAt: inHours(-1), minAge: 21 }));
    put("events/tonight/private/location", address);
    put("events/over", party("host", { status: "ended", startsAt: inHours(-80), endsAt: inHours(-72) }));
    put("events/over/private/location", address);
    put("events/open", party("host", { location: { ...place, hiddenUntilApproved: false } }));
    put("events/open/private/location", address);
    put("eventMembers/rooftop_host", row("rooftop", "host", "host"));
    for (const e of ["rooftop", "secret", "tonight", "over"]) put(`eventMembers/${e}_alice`, row(e, "alice"));
    put("eventRequests/rooftop_bob", request("rooftop", "bob"));
    put("events/rooftop/polls/song", {
      eventId: "rooftop",
      question: "Next song?",
      createdBy: "host",
      options: [
        { id: "o0", label: "A", votes: 0 },
        { id: "o1", label: "B", votes: 0 },
      ],
      votedBy: { host: "o0" },
      closesAt: null,
      createdAt: now(),
    });
    put("chats/event_rooftop", partyChat("rooftop", ["host", "alice"], { unread: { alice: 3, host: 1 } }));
    put("chats/event_rooftop/messages/hello", message("host", { reactions: { "🔥": ["host"] } }));
    put("media/pic", mediaRow("alice", { likedBy: ["host"], likeCount: 1 }));
    put("media/pic/comments/c1", comment("alice"));
    put("stories/s1", story("alice", { viewedBy: ["bob"] }));
    put("friends/alice_bob", friendship("alice", "bob"));
    put("notifications/n1", { userId: "alice", type: "eventLive", read: false });
    await b.commit();
    await uploadBytes(ref(c.storage(), "media/rooftop/pic.jpg"), ...photo("alice"));
    await uploadBytes(ref(c.storage(), "chatMedia/event_rooftop/1.jpg"), ...photo("alice"));
  });
});

const all = (uids, fn) => Promise.all(uids.map(fn));
/** Documents the server or an earlier evening left behind. */
const given = (docs) =>
  env.withSecurityRulesDisabled((c) =>
    all(Object.entries(docs), ([path, data]) => setDoc(doc(c.firestore(), path), data, { merge: true })));

describe("the hidden address", () => {
  const read = (uid, id = "rooftop") => getDoc(at(uid, `events/${id}/private/location`));

  test("host, co-host and approved guests read it", () =>
    all(["host", "carol", "alice"], (u) => assertSucceeds(read(u))));
  test("someone who only asked, or a stranger, doesn't", () =>
    all(["bob", "mallory"], (u) => assertFails(read(u))));
  test("P2-10: an address the host made public is for everyone", () => assertSucceeds(read("mallory", "open")));
  test("P2-11: two days after the party it closes for guests", async () => {
    await assertFails(read("alice", "over"));
    await assertSucceeds(read("host", "over"));
  });
  test("a guest can't change it", () =>
    assertFails(updateDoc(at("alice", "events/rooftop/private/location"), { address: "x" })));
  test("it can't be put on the public party", async () => {
    await assertFails(updateDoc(at("host", "events/rooftop"), { "location.exact": address.exact }));
    await assertFails(updateDoc(at("host", "events/rooftop"), { "location.approx.address": "Hidden 1" }));
  });
  test("P1-7: a private party's details are for its guests", async () => {
    const see = (uid) => getDoc(at(uid, "events/rooftop/private/details"));
    await all(["host", "carol", "alice"], (u) => assertSucceeds(see(u)));
    await all(["bob", "mallory"], (u) => assertFails(see(u)));
    await assertFails(updateDoc(at("alice", "events/rooftop/private/details"), { description: "x" }));
  });
});

describe("parties", () => {
  /** What the app writes when a host publishes. */
  const publish = (uid, event = party(uid), over = {}) => {
    const d = db(uid);
    const b = writeBatch(d);
    b.set(doc(d, "events/new"), event);
    b.set(doc(d, "events/new/private/location"), over.address ?? address);
    b.set(doc(d, "events/new/private/details"), details);
    b.set(doc(d, `eventMembers/new_${uid}`), over.row ?? row("new", uid, "host"));
    b.set(doc(d, "chats/event_new"), partyChat("new", [uid], { photoUrl: event.coverUrl, ...over.chat }));
    if (over.entry) b.set(doc(d, "events/new/private/entry"), over.entry);
    return b.commit();
  };

  test("a host switches off what the party does without, and nothing else", async () => {
    await assertSucceeds(publish("bob", party("bob", { title: "BB", description: "", off: ["wall", "games", "bell", "knock"] }), { chat: { name: "BB" } }));
    const bad = (off) => assertFails(publish("bob", party("bob", { off })));
    await bad(["chat"]);
    await bad("wall");
    await bad(["wall", "wall", "wall", "wall", "wall"]);
    const set = (uid, off) => updateDoc(at(uid, "events/rooftop"), { off, updatedAt: now() });
    await assertSucceeds(set("host", ["games"]));
    await assertSucceeds(set("host", []));
    await assertFails(set("host", ["guests"]));
    await assertFails(set("alice", ["wall"]));
  });
  test("anyone signed in publishes one of their own", () => assertSucceeds(publish("bob")));
  test("a paid, private party with a cover and an age limit too", () =>
    assertSucceeds(
      publish(
        "bob",
        party("bob", {
          coverUrl: "https://example.com/c.jpg",
          entry: { type: "paid", price: 1050, currency: "EUR" },
          visibility: "private",
          minAge: 21,
          rules: ["No glass", "Shoes off"],
          dressCode: "Neon",
        }),
        { chat: { photoUrl: "https://example.com/c.jpg" } },
      ),
    ));
  test("but not in someone else's name", async () => {
    await assertFails(publish("mallory", party("host")));
    await assertFails(publish("mallory", party("mallory", { host: { ...person("host"), isVerified: true, rating: 5 } })));
  });
  test("P1-26: nor featured, or with made-up numbers, badge or co-hosts", async () => {
    const bad = (x) => assertFails(publish("mallory", party("mallory", x)));
    await bad({ isFeatured: true });
    await bad({ counts: { approved: 999, pending: 0, interested: 0, media: 0 } });
    await bad({ host: { ...person("mallory"), isVerified: true, rating: 0 } });
    await bad({ coHostIds: ["host"] });
    await bad({ reminderSent: true });
  });
  test("P0-4: a malformed party is refused", async () => {
    const without = (key) => {
      const { [key]: _gone, ...rest } = party("mallory");
      return rest;
    };
    for (const key of ["entry", "host", "counts", "location", "title", "rules", "status"])
      await assertFails(publish("mallory", without(key)));
    const bad = (x) => assertFails(publish("mallory", party("mallory", x)));
    await bad({ title: "x".repeat(61) });
    await bad({ capacity: "many" });
    await bad({ entry: { type: "paid", price: null, currency: "EUR" } });
    await bad({ rules: [{ a: 1 }] });
    await bad({ status: "live" });
    await bad({ extra: "x" });
  });
  test("P0-4: a party can't stay live for years, or be over already", async () => {
    await assertFails(publish("mallory", party("mallory", { endsAt: inHours(24 * 365) })));
    await assertFails(publish("mallory", party("mallory", { startsAt: inHours(-8), endsAt: inHours(-2) })));
  });
  test("P1-27: coordinates are numbers on this planet", async () => {
    const spot = (approx) => party("mallory", { location: { ...place, approx: { ...place.approx, ...approx } } });
    await assertFails(publish("mallory", spot({ latitude: "(alert(1),37.9)" })));
    await assertFails(publish("mallory", spot({ longitude: 200 })));
  });
  test("a cover video is a link too", async () => {
    await assertSucceeds(publish("bob", party("bob", { coverVideoUrl: "https://example.com/c.mp4" })));
    await assertFails(updateDoc(at("host", "events/rooftop"), { coverVideoUrl: "file:///sdcard/c.mp4" }));
    await assertSucceeds(updateDoc(at("host", "events/rooftop"), { coverVideoUrl: null }));
  });
  test("hosted again: only after a party of your own, under its own name", async () => {
    const last = { id: "over", title: "Rooftop", startsAt: inHours(-80), albumShared: true };
    const again = (uid, previous, x) => publish(uid, party(uid, { previous, albumOpenTo: [], ...x }));
    await assertFails(again("bob", last));
    await assertFails(again("carol", { ...last, id: "rooftop" }));
    await assertFails(again("host", { ...last, title: "The best night in Athens" }));
    await assertFails(again("host", { ...last, id: "nowhere" }));
    await assertFails(again("host", { ...last, address: "Hidden 1" }));
    await assertFails(again("host", last, { albumOpenTo: ["secret"] }));
    // With everything a party can have: the rules have a limit of their own.
    await assertSucceeds(
      again("host", last, {
        coverUrl: "https://example.com/c.jpg",
        coverVideoUrl: "https://example.com/c.mp4",
        playlistUrl: "https://example.com/playlist",
        dressCode: "Neon",
        rules: ["No glass", "Shoes off"],
        minAge: 21,
        amenities: ["dj", "drinks", "view", "dancefloor", "soundsystem", "garden"],
        music: ["house", "disco", "techno", "indie", "greek"],
        entry: { type: "paid", price: 1050, currency: "EUR" },
      }),
    );
    await assertFails(updateDoc(at("host", "events/new"), { previous: null }));
  });
  test("a party with Key Hour, all three jobs and a bell fits in the rules' limit too", async () => {
    const full = party("host", {
      previous: { id: "over", title: "Rooftop", startsAt: inHours(-80), albumShared: true },
      coverUrl: "https://example.com/c.jpg",
      coverVideoUrl: "https://example.com/c.mp4",
      playlistUrl: "https://example.com/playlist",
      dressCode: "Neon",
      rules: ["No glass", "Shoes off"],
      minAge: 21,
      amenities: ["dj", "drinks", "view", "dancefloor", "soundsystem", "garden"],
      music: ["house", "disco", "techno", "indie", "greek"],
      keyHour: { opensBefore: 300, locksAfter: 120 },
      jobs: { door: 0, music: 60, introducer: 120 },
      off: ["wall", "games", "knock"],
    });
    const entry = { bell: "Papadaki", floor: "4", hint: "Blue door", exit: "Quietly" };
    await assertSucceeds(publish("host", full, { entry }));
  });
  test("nobody signed out sees parties", () => assertFails(getDoc(doc(signedOut(), "events/rooftop"))));
  test("an invite-only party is seen by its guests only", async () => {
    await assertSucceeds(getDoc(at("alice", "events/secret")));
    await assertFails(getDoc(at("mallory", "events/secret")));
  });
  test("the lists on Home and Explore can be read, invite-only parties not", async () => {
    const list = (kinds) =>
      getDocs(
        query(
          collection(db("mallory"), "events"),
          where("status", "in", ["upcoming", "live"]),
          where("visibility", "in", kinds),
          where("endsAt", ">", Timestamp.now()),
          limit(100),
        ),
      );
    await assertSucceeds(list(["public", "private"]));
    await assertFails(list(["inviteOnly"]));
  });
  test("P2-24: a host's page lists their open parties", async () => {
    const hosted = (...more) =>
      getDocs(query(collection(db("mallory"), "events"), where("hostId", "==", "host"), ...more));
    await assertSucceeds(hosted(where("visibility", "in", ["public", "private"])));
    await assertFails(hosted());
  });
  test("host and co-host edit, guests don't", async () => {
    await all(["host", "carol"], (u) => assertSucceeds(updateDoc(at(u, "events/rooftop"), { title: u })));
    await assertFails(updateDoc(at("alice", "events/rooftop"), { title: "x" }));
  });
  test("a host cancels, and can't bring it back or cancel what is over", async () => {
    await assertSucceeds(updateDoc(at("host", "events/rooftop"), { status: "cancelled", updatedAt: now() }));
    await assertFails(updateDoc(at("host", "events/rooftop"), { status: "upcoming" }));
    await assertFails(updateDoc(at("host", "events/over"), { status: "cancelled" }));
  });
  test("not even the host changes counters, badge or featured, or deletes the party", async () => {
    const edit = (x) => assertFails(updateDoc(at("host", "events/rooftop"), x));
    await edit({ "counts.approved": 99 });
    await edit({ isFeatured: true });
    await edit({ "host.isVerified": true });
    await edit({ status: "live" });
    await edit({ entry: deleteField() });
    await edit({ capacity: 1 });
    await assertFails(deleteDoc(at("host", "events/rooftop")));
  });
});

describe("requests and guests", () => {
  const mine = (id = "rooftop") => at("mallory", `eventRequests/${id}_mallory`);

  test("P1-4: a guest asks, takes it back and asks again", async () => {
    await assertSucceeds(getDoc(mine()));
    await assertSucceeds(setDoc(mine(), request("rooftop", "mallory")));
    await assertSucceeds(updateDoc(mine(), { status: "cancelled", answeredAt: now() }));
    await assertSucceeds(setDoc(mine(), request("rooftop", "mallory", { plusOnes: 1 })));
  });
  test("after a no, or a yes, asking again is refused", async () => {
    for (const status of ["rejected", "blocked", "approved"]) {
      await env.withSecurityRulesDisabled((c) =>
        setDoc(doc(c.firestore(), "eventRequests/rooftop_mallory"), request("rooftop", "mallory", { status })));
      await assertFails(setDoc(mine(), request("rooftop", "mallory")));
    }
  });
  test("nobody asks for someone else, for six friends, or already approved", async () => {
    await assertFails(setDoc(at("mallory", "eventRequests/rooftop_carol"), request("rooftop", "carol")));
    await assertFails(setDoc(mine(), request("rooftop", "mallory", { plusOnes: 6 })));
    await assertFails(setDoc(mine(), request("rooftop", "mallory", { status: "approved" })));
  });
  test("P1-26: or with another face, age or history", async () => {
    const user = request("rooftop", "mallory").user;
    const { user: _gone, ...noUser } = request("rooftop", "mallory");
    await assertFails(setDoc(mine(), noUser));
    await assertFails(setDoc(mine(), { ...noUser, user: { ...user, displayName: "host" } }));
    await assertFails(setDoc(mine(), { ...noUser, user: { ...user, age: 30 } }));
    await assertFails(setDoc(mine(), { ...noUser, user: { ...user, attended: 40 } }));
    await assertFails(setDoc(mine(), { ...noUser, user, hostId: "mallory" }));
  });
  test("nobody asks for a party that is over, invite-only or their own", async () => {
    await assertFails(setDoc(mine("over"), request("over", "mallory")));
    await assertFails(setDoc(mine("secret"), request("secret", "mallory")));
    await assertFails(setDoc(at("host", "eventRequests/rooftop_host"), request("rooftop", "host")));
  });
  test("P1-6: an age limit needs a birth date, and an old enough one", async () => {
    const born = async (date) => {
      await env.withSecurityRulesDisabled((c) =>
        setDoc(doc(c.firestore(), "users/mallory/private/account"), { birthDate: Timestamp.fromDate(date) }));
      return setDoc(mine("tonight"), request("tonight", "mallory"));
    };
    const yearsAgo = (years, days = 0) => {
      const d = new Date();
      d.setUTCFullYear(d.getUTCFullYear() - years);
      d.setUTCDate(d.getUTCDate() + days);
      return d;
    };
    await assertFails(setDoc(mine("tonight"), request("tonight", "mallory")));
    await assertFails(born(yearsAgo(16)));
    await assertFails(born(yearsAgo(21, 3)));
    await assertSucceeds(born(yearsAgo(21, -1)));
  });
  test("P1-5: nobody answers a request by hand, not even the host", () =>
    all(["bob", "alice", "mallory", "host", "carol"], (u) =>
      assertFails(updateDoc(at(u, "eventRequests/rooftop_bob"), { status: "approved" }))));
  test("the host lists the requests, a stranger can't", async () => {
    const list = (uid) =>
      getDocs(query(collection(db(uid), "eventRequests"), where("eventId", "==", "rooftop")));
    await all(["host", "carol"], (u) => assertSucceeds(list(u)));
    await assertFails(list("mallory"));
  });
  test("nobody puts themselves on the guest list", async () => {
    await assertFails(setDoc(at("mallory", "eventMembers/rooftop_mallory"), row("rooftop", "mallory")));
    await assertFails(setDoc(at("mallory", "eventMembers/rooftop_mallory"), row("rooftop", "mallory", "host")));
  });
  test("P2-14: a guest checks in once the party is on, and changes nothing else", async () => {
    await assertFails(updateDoc(at("alice", "eventMembers/rooftop_alice"), { checkedInAt: now() }));
    const tonight = at("alice", "eventMembers/tonight_alice");
    await assertFails(updateDoc(tonight, { role: "host" }));
    await assertFails(updateDoc(tonight, { checkedInAt: inHours(-5) }));
    await assertFails(updateDoc(at("bob", "eventMembers/tonight_alice"), { checkedInAt: now() }));
    await assertSucceeds(updateDoc(tonight, { checkedInAt: now() }));
    await assertFails(updateDoc(tonight, { checkedInAt: now() }));
  });
  test("P0-6: a stranger can't list the parties someone goes to, or a party's guests", async () => {
    const rows = (uid, field, value) =>
      getDocs(query(collection(db(uid), "eventMembers"), where(field, "==", value)));
    await assertFails(rows("mallory", "userId", "alice"));
    await assertFails(rows("mallory", "eventId", "rooftop"));
    await assertFails(getDocs(collection(db("mallory"), "eventMembers")));
    await assertSucceeds(rows("alice", "userId", "alice"));
    await all(["alice", "host", "carol"], (u) => assertSucceeds(rows(u, "eventId", "rooftop")));
  });
});

describe("the night", () => {
  const poll = (uid) => at(uid, "events/rooftop/polls/song");

  test("guests vote, change their mind and react, strangers don't", async () => {
    const act = async (uid, check) => {
      await check(updateDoc(poll(uid), { [`votedBy.${uid}`]: "o1" }));
      await check(updateDoc(poll(uid), { [`votedBy.${uid}`]: "o0" }));
      await check(
        addDoc(collection(db(uid), "events/rooftop/reactions"), {
          eventId: "rooftop",
          userId: uid,
          emoji: "🔥",
          createdAt: now(),
        }),
      );
    };
    await act("alice", assertSucceeds);
    await act("mallory", assertFails);
  });
  test("P2-46: a guest can't rewrite the question, the totals or other people's votes", async () => {
    await assertFails(updateDoc(poll("alice"), { question: "x" }));
    await assertFails(updateDoc(poll("alice"), { options: [] }));
    await assertFails(updateDoc(poll("alice"), { "votedBy.host": "o1" }));
    await assertFails(updateDoc(poll("alice"), { votedBy: { alice: "o1" } }));
  });
  test("a closed poll stays closed", async () => {
    await env.withSecurityRulesDisabled((c) =>
      updateDoc(doc(c.firestore(), "events/rooftop/polls/song"), { closesAt: inHours(-1) }));
    await assertFails(updateDoc(poll("alice"), { "votedBy.alice": "o1" }));
  });
  test("only the host's side announces and asks", async () => {
    const announce = (uid, x = {}) =>
      addDoc(collection(db(uid), "events/rooftop/announcements"), {
        eventId: "rooftop",
        hostId: uid,
        text: "Pizza!",
        pinned: false,
        createdAt: now(),
        ...x,
      });
    const ask = (uid) =>
      addDoc(collection(db(uid), "events/rooftop/polls"), {
        eventId: "rooftop",
        createdBy: uid,
        question: "Pizza?",
        options: [{ id: "o0", label: "Yes", votes: 0 }, { id: "o1", label: "No", votes: 0 }],
        votedBy: {},
        closesAt: null,
        createdAt: now(),
      });
    await all(["host", "carol"], (u) => Promise.all([assertSucceeds(announce(u)), assertSucceeds(ask(u))]));
    await all(["alice", "mallory"], (u) => Promise.all([assertFails(announce(u)), assertFails(ask(u))]));
    await assertFails(announce("host", { text: { a: 1 } }));
  });
});

describe("Key Hour", () => {
  const read = (uid, what = "location") => getDoc(at(uid, `events/rooftop/private/${what}`));
  const key = (uid, x = {}) =>
    setDoc(at(uid, `events/rooftop/keys/${uid}`), { answer: "coming", plusOnes: 0, answeredAt: now(), ...x });
  // The party is from 3 to 8 hours from now.
  const opens = (opensBefore, x = {}) =>
    given({ "events/rooftop": { keyHour: { opensBefore: opensBefore * 60, locksAfter: 120 }, ...x } });
  beforeEach(() => given({ "events/rooftop/private/entry": { bell: "Papadaki", floor: "4", hint: null, exit: null } }));

  test("before it opens the address is shut for guests, not for the host", async () => {
    await opens(2);
    await all(["location", "entry"], (what) => assertFails(read("alice", what)));
    await all(["host", "carol"], (u) => assertSucceeds(read(u)));
    await assertFails(key("alice"));
  });
  test("a guest's own yes opens it, nobody else's", async () => {
    await opens(4);
    await assertFails(read("alice"));
    await assertFails(setDoc(at("host", "events/rooftop/keys/alice"), { answer: "coming", plusOnes: 0, answeredAt: now() }));
    await assertFails(key("mallory"));
    await assertFails(key("alice", { answer: "cant" }));
    await assertFails(key("alice", { plusOnes: 2 }));
    await assertFails(key("alice", { answeredAt: inHours(-1) }));
    await assertSucceeds(key("alice"));
    await all(["location", "entry"], (what) => assertSucceeds(read("alice", what)));
    await all(["bob", "mallory"], (u) => assertFails(read(u)));
  });
  test("a guest who said yes and was taken off the list sees nothing anymore", async () => {
    await opens(4);
    await assertSucceeds(key("alice"));
    await assertSucceeds(read("alice"));
    await env.withSecurityRulesDisabled((c) => deleteDoc(doc(c.firestore(), "eventMembers/rooftop_alice")));
    await all(["location", "entry"], (what) => assertFails(read("alice", what)));
    await assertFails(key("alice"));
  });
  test("it locks again after the party, whatever was answered", async () => {
    await given({ "events/rooftop/keys/alice": { answer: "coming", plusOnes: 0, answeredAt: inHours(-4) } });
    await opens(5, { startsAt: inHours(-8), endsAt: inHours(-3) });
    await assertFails(read("alice"));
    await assertFails(key("alice"));
  });
  test("a guest brings as many as were agreed, or fewer", async () => {
    await opens(4);
    await given({ "eventMembers/rooftop_alice": { plusOnes: 2 } });
    await assertFails(key("alice", { plusOnes: 3 }));
    await assertSucceeds(key("alice", { plusOnes: 1 }));
  });
  test("the host sees every answer and asks a silent guest again, once", async () => {
    await opens(4);
    const ask = (uid) => setDoc(at(uid, "events/rooftop/keys/alice"),
      { answer: null, plusOnes: 0, answeredAt: null, askedAgainAt: now() });
    await all(["alice", "mallory"], (u) => assertFails(ask(u)));
    await assertSucceeds(ask("host"));
    await assertFails(updateDoc(at("host", "events/rooftop/keys/alice"), { askedAgainAt: now() }));
    await assertFails(updateDoc(at("host", "events/rooftop/keys/alice"), { answer: "coming" }));
    await assertSucceeds(updateDoc(at("alice", "events/rooftop/keys/alice"), { answer: "coming", answeredAt: now() }));
    await assertSucceeds(getDocs(collection(db("carol"), "events/rooftop/keys")));
    await all(["alice", "mallory"], (u) => assertFails(getDocs(collection(db(u), "events/rooftop/keys"))));
    await assertSucceeds(getDoc(at("alice", "events/rooftop/keys/alice")));
  });
  test("the hours fit the party, and only the host sets them", async () => {
    const set = (uid, keyHour) => updateDoc(at(uid, "events/rooftop"), { keyHour });
    await assertFails(set("alice", null));
    await assertFails(set("host", { opensBefore: -60, locksAfter: 120 }));
    await assertFails(set("host", { opensBefore: 300, locksAfter: 60 * 80 }));
    await assertFails(set("host", { opensBefore: "5", locksAfter: 120 }));
    await assertFails(set("host", { opensBefore: 300 }));
    await assertSucceeds(set("host", { opensBefore: 300, locksAfter: 120 }));
    await assertSucceeds(set("host", null));
  });
  test("the host's side writes the bell and the floor, short", async () => {
    const entry = (uid, x) => setDoc(at(uid, "events/rooftop/private/entry"), { bell: "P", floor: null, hint: null, exit: null, ...x });
    await assertSucceeds(entry("carol"));
    await assertFails(entry("host", { bell: "x".repeat(61) }));
    await assertFails(entry("host", { address: "Hidden 1" }));
    await assertFails(entry("alice"));
  });
});

describe("knocks, friends and jobs on a request", () => {
  const ask = (x) => setDoc(at("mallory", "eventRequests/rooftop_mallory"), request("rooftop", "mallory", x));
  const friend = (i, x = {}) => ({ id: `g${i}`, name: "Eleni", status: "with", ...x });

  test("everything together, as the app sends it", () =>
    assertSucceeds(ask({
      plusOnes: 5, guests: [0, 1, 2, 3, 4].map((i) => friend(i)), guestsOldEnough: true,
      knock: [120, 300, 90, 90, 400, 200, 60], job: "door",
    })));
  test("a knock is at most eight taps, and only numbers", async () => {
    await assertSucceeds(ask({ knock: [] }));
    for (const knock of [[1, 2, 3, 4, 5, 6, 7, 8], ["x"], [-1], [99999], "tap", [{ a: 1 }]])
      await assertFails(ask({ knock }));
  });
  test("a knock stays as it was while it waits, and asking again may bring another", async () => {
    await assertSucceeds(ask({ knock: [100] }));
    const mine = at("mallory", "eventRequests/rooftop_mallory");
    await assertFails(updateDoc(mine, { knock: [200] }));
    await assertFails(updateDoc(mine, { status: "cancelled", answeredAt: now(), knock: [200] }));
    await given({ "eventRequests/rooftop_mallory": request("rooftop", "mallory", { status: "cancelled", knock: [100] }) });
    await assertSucceeds(ask({ knock: [200, 300] }));
  });
  test("friends have a first name each, or none has", async () => {
    await assertFails(ask({ plusOnes: 2, guests: [friend(0)] }));
    await assertFails(ask({ plusOnes: 1, guests: [friend(0, { name: "" })] }));
    await assertFails(ask({ plusOnes: 1, guests: [friend(0, { name: "x".repeat(25) })] }));
    await assertFails(ask({ plusOnes: 1, guests: [friend(0, { status: "keyUsed" })] }));
    await assertFails(ask({ plusOnes: 1, guests: [friend(0, { surname: "Papadaki" })] }));
  });
  test("nobody gives themselves a job, or says that the host looked", async () => {
    await assertFails(ask({ job: "bouncer" }));
    await assertFails(ask({ jobGiven: true }));
    await assertFails(ask({ seenAt: now() }));
  });
  test("a guest offers a job later and gives it back, the host hands it out", async () => {
    await given({ "eventRequests/rooftop_alice": request("rooftop", "alice", { status: "approved" }) });
    const mine = (uid, x) => updateDoc(at(uid, "eventRequests/rooftop_alice"), x);
    await assertSucceeds(mine("alice", { job: "music" }));
    await assertFails(mine("alice", { job: "door" }));
    await assertFails(mine("alice", { jobGiven: true }));
    await assertFails(mine("host", { jobGiven: true }));
    await assertFails(mine("mallory", { job: null }));
    await assertSucceeds(mine("alice", { job: null }));
  });
  test("the host's side says once that it looked", async () => {
    const seen = (uid, x = {}) => updateDoc(at(uid, "eventRequests/rooftop_bob"), { seenAt: now(), ...x });
    await all(["bob", "alice"], (u) => assertFails(seen(u)));
    await assertFails(seen("host", { status: "approved" }));
    await assertFails(seen("host", { seenAt: inHours(-3) }));
    await assertSucceeds(seen("carol"));
    await assertFails(seen("host"));
  });
  test("you can ask whether you asked, not whether someone else did", async () => {
    await assertSucceeds(getDoc(at("mallory", "eventRequests/rooftop_mallory")));
    await assertFails(getDoc(at("mallory", "eventRequests/rooftop_carol")));
    await assertFails(getDoc(at("mallory", "eventRequests/rooftop_bob")));
  });
  test("a party has up to three jobs, and never a paid one", async () => {
    const set = (jobs, x = {}) => updateDoc(at("host", "events/rooftop"), { jobs, ...x });
    await assertSucceeds(set({ door: 0, music: 60, introducer: 30 }));
    await assertSucceeds(set({}));
    await assertFails(set({ bouncer: 0 }));
    await assertFails(set({ door: -30 }));
    await assertFails(set({ door: "late" }));
    await assertFails(set({ door: 0 }, { entry: { type: "paid", price: 500, currency: "EUR" } }));
    await assertFails(set({ door: 0 }, { jobsTaken: ["door"] }));
  });
});

describe("the door", () => {
  const ringing = (uid, x = {}) =>
    setDoc(at(uid, `events/tonight/rings/${uid}`),
      { plusOnes: 0, knock: null, at: now(), count: 1, status: "waiting", takenBy: null, ...x });
  const door = (uid, x) => setDoc(at(uid, "events/tonight/private/door"), { people: [], watching: {}, ...x });
  const waiting = (x = {}) =>
    ({ plusOnes: 0, knock: null, at: inHours(-0.1), count: 1, status: "waiting", takenBy: null, ...x });
  const guest = (uid, x = {}) => given({ [`eventMembers/tonight_${uid}`]: { ...row("tonight", uid), ...x } });

  test("a guest rings on the night, for themselves", async () => {
    await assertSucceeds(ringing("alice", { knock: [100, 200] }));
    await assertFails(ringing("mallory"));
    await assertFails(setDoc(at("alice", "events/tonight/rings/bob"), waiting({ at: now() })));
    await assertFails(setDoc(at("alice", "events/rooftop/rings/alice"), waiting({ at: now() })));
    await assertFails(setDoc(at("alice", "events/over/rings/alice"), waiting({ at: now() })));
  });
  test("not already let in, not without a key", async () => {
    await assertFails(ringing("alice", { status: "in" }));
    await assertFails(ringing("alice", { takenBy: "host" }));
    await given({ "events/tonight": { keyHour: { opensBefore: 300, locksAfter: 120 } } });
    await assertFails(ringing("alice"));
    await given({ "events/tonight/keys/alice": { answer: "coming", plusOnes: 0, answeredAt: inHours(-2) } });
    await assertSucceeds(ringing("alice"));
  });
  test("again after a minute, and five times at most", async () => {
    await given({ "events/tonight/rings/alice": waiting({ at: Timestamp.now() }) });
    await assertFails(ringing("alice", { count: 2 }));
    await given({ "events/tonight/rings/alice": waiting() });
    await assertFails(ringing("alice", { count: 1 }));
    await assertSucceeds(ringing("alice", { count: 2 }));
    await given({ "events/tonight/rings/alice": waiting({ count: 5 }) });
    await assertFails(ringing("alice", { count: 6 }));
  });
  test("the first to take a ring has it, and lets them in", async () => {
    await given({ "events/tonight/rings/alice": waiting(), "events/tonight": { coHostIds: ["carol"] } });
    const set = (uid, x) => updateDoc(at(uid, "events/tonight/rings/alice"), x);
    await assertFails(set("alice", { status: "in" }));
    await assertFails(set("mallory", { status: "taken", takenBy: "mallory" }));
    await assertFails(set("host", { status: "taken", takenBy: "carol" }));
    await assertFails(set("host", { status: "in" }));
    await assertSucceeds(set("host", { status: "taken", takenBy: "host" }));
    await assertFails(set("carol", { status: "taken", takenBy: "carol" }));
    await assertFails(set("carol", { status: "in" }));
    await assertSucceeds(set("host", { status: "in" }));
  });
  test("people at the door see who rings, other guests don't", async () => {
    await guest("bob");
    await given({ "events/tonight/rings/alice": waiting() });
    const list = (uid) => getDocs(collection(db(uid), "events/tonight/rings"));
    await assertFails(list("bob"));
    await given({ "events/tonight/private/door": { people: ["bob"], watching: {} } });
    await assertSucceeds(list("bob"));
    await assertSucceeds(list("host"));
    await assertFails(list("alice"));
    await assertFails(list("mallory"));
    await assertSucceeds(getDoc(at("alice", "events/tonight/rings/alice")));
  });
  test("the door job opens the list for its own three quarters of an hour", async () => {
    await given({ "events/tonight/rings/alice": waiting() });
    const list = () => getDocs(collection(db("bob"), "events/tonight/rings"));
    const job = (kind, from, to) => ({ job: { kind, startsAt: inHours(from), endsAt: inHours(to) } });
    await guest("bob", job("door", -0.2, 0.5));
    await assertSucceeds(list());
    await assertSucceeds(door("bob", { watching: { bob: now() } }));
    await guest("bob", job("door", -2, -1));
    await assertFails(list());
    await guest("bob", job("music", -0.2, 0.5));
    await assertFails(list());
  });
  test("the host picks up to three guests, and people watch for themselves", async () => {
    await guest("bob");
    await assertFails(door("host", { people: ["mallory"] }));
    await assertFails(door("bob", { people: ["bob"] }));
    await assertFails(door("host", { people: ["bob", "alice", "bob", "alice"] }));
    await assertSucceeds(door("host", { people: ["bob"] }));
    const watch = (uid, x) => updateDoc(at(uid, "events/tonight/private/door"), x);
    await assertSucceeds(watch("bob", { "watching.bob": now() }));
    await assertFails(watch("bob", { "watching.host": now() }));
    await assertFails(watch("bob", { people: ["bob", "alice"] }));
    await assertFails(watch("alice", { "watching.alice": now() }));
    await assertSucceeds(watch("bob", { "watching.bob": deleteField() }));
    await assertSucceeds(getDoc(at("alice", "events/tonight/private/door")));
    await assertFails(getDoc(at("mallory", "events/tonight/private/door")));
  });
  test("\"It's not them\" comes from who took the ring, and only the host reads it", async () => {
    await guest("bob");
    await given({
      "events/tonight/private/door": { people: ["bob"], watching: {} },
      "events/tonight/rings/alice": waiting({ status: "taken", takenBy: "bob" }),
    });
    const alert = (uid) => setDoc(at(uid, "events/tonight/doorAlerts/alice"), { by: uid, at: now() });
    await all(["alice", "mallory", "host"], (u) => assertFails(alert(u)));
    await assertSucceeds(alert("bob"));
    const see = (uid) => getDoc(at(uid, "events/tonight/doorAlerts/alice"));
    await all(["alice", "bob"], (u) => assertFails(see(u)));
    await assertSucceeds(see("host"));
  });
});

describe("the end of the night", () => {
  const ending = (x = {}) => ({
    songsLeft: 3, options: [{ id: "s0", label: "One" }, { id: "s1", label: "Two" }], line: "Thank you",
    tally: {}, winnerId: null, startedAt: now(), ...x,
  });
  const live = (uid, id = "tonight") => at(uid, `events/${id}/live/ending`);
  const vote = (uid, optionId, as = uid) =>
    setDoc(at(uid, `events/tonight/live/ending/votes/${as}`), { optionId, at: now() });
  beforeEach(() => given({ "events/tonight": { startsAt: inHours(-3) } }));

  test("the host starts the last three songs, not in the first hour", async () => {
    await all(["alice", "mallory"], (u) => assertFails(setDoc(live(u), ending())));
    await assertFails(setDoc(live("host", "rooftop"), ending()));
    await given({ "events/tonight": { startsAt: inHours(-0.5) } });
    await assertFails(setDoc(live("host"), ending()));
    await given({ "events/tonight": { startsAt: inHours(-3) } });
    await assertFails(setDoc(live("host"), ending({ songsLeft: 1 })));
    await assertFails(setDoc(live("host"), ending({ line: "x".repeat(141) })));
    await assertFails(setDoc(live("host"), ending({ options: [{ id: "x", label: "One" }] })));
    await assertSucceeds(setDoc(live("host"), ending()));
    await assertSucceeds(getDoc(live("alice")));
    await assertFails(getDoc(live("mallory")));
  });
  test("one song at a time, and the choice stays", async () => {
    await given({ "events/tonight/live/ending": ending({ startedAt: inHours(-0.1) }) });
    const set = (uid, x) => updateDoc(live(uid), x);
    await assertFails(set("alice", { songsLeft: 2 }));
    await assertFails(set("host", { songsLeft: 1 }));
    await assertFails(set("host", { options: [] }));
    await assertFails(set("host", { tally: { s0: "many" } }));
    await assertSucceeds(set("host", { songsLeft: 2, tally: { s0: 3 } }));
    await assertSucceeds(set("host", { songsLeft: 1, winnerId: "s0" }));
    // "Not yet" is for the first minutes.
    await assertFails(deleteDoc(live("host")));
    await given({ "events/tonight/live/ending": { startedAt: Timestamp.now() } });
    await assertFails(deleteDoc(live("alice")));
    await assertSucceeds(deleteDoc(live("host")));
  });
  test("a guest votes for themselves, for a song that is there, in secret", async () => {
    await given({ "events/tonight/live/ending": ending() });
    await assertSucceeds(vote("alice", "s0"));
    await assertSucceeds(vote("alice", "s1"));
    await assertFails(vote("alice", "s2"));
    await assertFails(vote("alice", "s0", "host"));
    await assertFails(vote("mallory", "s0"));
    const votes = (uid) => getDocs(collection(db(uid), "events/tonight/live/ending/votes"));
    await assertSucceeds(votes("host"));
    await assertFails(votes("alice"));
    await given({ "events/tonight/live/ending": { songsLeft: 1 } });
    await assertFails(vote("alice", "s0"));
  });
  test("the host closes the night, once", async () => {
    const close = (uid) => updateDoc(at(uid, "events/tonight"), { endsAt: now(), updatedAt: now() });
    await assertFails(close("alice"));
    await assertSucceeds(close("host"));
    await assertFails(close("host"));
  });
  test("the host closes the night without three last songs too", async () => {
    await assertSucceeds(updateDoc(at("host", "events/tonight"), { endsAt: now(), updatedAt: now() }));
    await assertFails(setDoc(live("host"), ending()));
  });
  test("what I said about a party is mine, who shows up is for hosts, and nobody writes either", async () => {
    await given({
      "reviews/tonight_alice": { eventId: "tonight", userId: "alice", hostId: "host", again: "no", good: [] },
      "hostVoices/host_alice": { hostId: "host", guestId: "alice", again: "no" },
      "events/tonight/records/alice": { came: 1, of: 4 },
    });
    await assertSucceeds(getDoc(at("alice", "reviews/tonight_alice")));
    // Not answered yet: nothing there, and no error.
    await assertSucceeds(getDoc(at("bob", "reviews/tonight_bob")));
    await all(["host", "bob"], (u) => assertFails(getDoc(at(u, "reviews/tonight_alice"))));
    await assertFails(getDocs(query(collection(db("host"), "reviews"), where("hostId", "==", "host"))));
    await all(["host", "alice"], (u) => assertFails(getDoc(at(u, "hostVoices/host_alice"))));
    await assertSucceeds(getDocs(collection(db("host"), "events/tonight/records")));
    await all(["alice", "mallory"], (u) => assertFails(getDoc(at(u, "events/tonight/records/alice"))));
    for (const path of ["reviews/tonight_alice", "hostVoices/host_alice", "events/tonight/records/alice"])
      await all(["alice", "host"], (u) => assertFails(setDoc(at(u, path), { userId: u, again: "yes", came: 9, of: 9 })));
    await assertFails(updateDoc(at("host", "users/host"), { hostScore: { again: 99, of: 99, liked: {} } }));
  });
  test("audit: an invite-only party that was full can be seen by who waits for it, and by nobody else", async () => {
    await given({
      "events/tonight": { visibility: "inviteOnly" },
      "eventRequests/tonight_bob": { eventId: "tonight", userId: "bob", status: "pending" },
      "eventRequests/tonight_mallory": { eventId: "tonight", userId: "mallory", status: "rejected" },
    });
    await assertSucceeds(getDoc(at("bob", "events/tonight")));
    await assertFails(getDoc(at("mallory", "events/tonight")));
    await assertFails(getDoc(at("zoe", "events/tonight")));
    await assertFails(getDoc(at("bob", "events/tonight/private/location")));
  });
  test("meeting people: the street for everyone in, a card for the two, the rest for nobody", async () => {
    await given({
      "events/tonight/live/street": { lights: 3, people: [] },
      "events/tonight/players/alice": { in: true, as: "woman" },
      "events/tonight/meets/m1": { userIds: ["alice", "host"], state: "open" },
      "events/tonight/private/meet": { players: {} },
    });
    const meets = (uid) => query(collection(db(uid), "events/tonight/meets"), where("userIds", "array-contains", uid));
    await all(["alice", "host"], (u) => assertSucceeds(getDoc(at(u, "events/tonight/live/street"))));
    await assertFails(getDoc(at("mallory", "events/tonight/live/street")));
    await assertSucceeds(getDoc(at("alice", "events/tonight/players/alice")));
    await all(["alice", "host"], (u) => assertSucceeds(getDocs(meets(u))));
    await assertFails(getDoc(at("bob", "events/tonight/meets/m1")));
    await assertFails(getDocs(collection(db("alice"), "events/tonight/meets")));
    // What somebody is looking for: not even for the host.
    await assertFails(getDoc(at("host", "events/tonight/players/alice")));
    await all(["alice", "host"], (u) => assertFails(getDoc(at(u, "events/tonight/private/meet"))));
    for (const path of ["live/street", "players/alice", "meets/m1", "private/meet"])
      await all(["alice", "host"], (u) => assertFails(setDoc(at(u, `events/tonight/${path}`), { lights: 99, userIds: [u] })));
  });
  test("how many are here: for guests to read, for nobody to write", async () => {
    await given({ "events/tonight/live/now": { checkedIn: 4, newHere: 1 } });
    await all(["alice", "host"], (u) => assertSucceeds(getDoc(at(u, "events/tonight/live/now"))));
    await assertFails(getDoc(at("mallory", "events/tonight/live/now")));
    await assertFails(setDoc(at("host", "events/tonight/live/now"), { checkedIn: 400, newHere: 1 }));
    await assertFails(getDoc(at("host", "events/tonight/private/newcomers")));
  });
});

describe("party games", () => {
  const game = (x = {}) => ({
    kind: "likely", sips: true, seed: 7, round: 0, phase: "ask", turnId: null, choice: null, tally: {},
    players: ["alice"], dealerId: "alice", startedAt: now(), roundAt: now(), ...x,
  });
  const PATH = "events/tonight/live/game";
  const table = (uid) => at(uid, PATH);
  const on = (x) => given({ [PATH]: game({ round: 2, players: ["alice", "host"], roundAt: Timestamp.now(), ...x }) });
  const set = (uid, x) => updateDoc(table(uid), x);
  const round = (x = {}) => ({ round: 3, phase: "ask", turnId: "host", choice: null, tally: {}, roundAt: now(), ...x });

  test("a guest opens a table, with only themselves at it", async () => {
    await assertFails(setDoc(table("mallory"), game({ players: ["mallory"], dealerId: "mallory" })));
    for (const wrong of [
      { kind: "poker" }, { players: ["alice", "host"] }, { players: [] }, { dealerId: "host" }, { round: 5 },
      { seed: -1 }, { sips: "yes" }, { phase: "show" }, { tally: { alice: 3 } }, { text: "hello" }, { startedAt: inHours(-1) },
    ]) await assertFails(setDoc(table("alice"), game(wrong)));
    const { seed: _, ...missing } = game();
    await assertFails(setDoc(table("alice"), missing));
    await assertSucceeds(setDoc(table("alice"), game()));
    await assertSucceeds(getDoc(table("host")));
    await assertFails(getDoc(table("mallory")));
  });
  test("not before the party and not after it", async () => {
    await given({ "events/tonight": { startsAt: inHours(1) } });
    await assertFails(setDoc(table("alice"), game()));
    await given({ "events/tonight": { startsAt: inHours(-5), endsAt: inHours(-1) } });
    await assertFails(setDoc(table("alice"), game()));
  });
  test("you sit down and get up yourself, and nobody else", async () => {
    await on({ players: ["host"], dealerId: "host", turnId: "host" });
    await assertFails(set("mallory", { players: ["host", "mallory"] }));
    await assertFails(set("alice", { players: ["host", "bob"] }));
    await assertFails(set("alice", { players: ["alice"], dealerId: "alice" }));
    await assertFails(set("alice", { players: ["host", "alice"], dealerId: "alice" }));
    await assertSucceeds(set("alice", { players: ["host", "alice"] }));
    await assertFails(set("alice", { players: ["host", "alice", "alice"] }));
    await assertFails(set("host", { players: ["alice"] }));
    await assertFails(set("host", { players: [], dealerId: null, turnId: null }));
    await assertSucceeds(set("host", { players: ["alice"], dealerId: "alice", turnId: null }));
    await on({ players: Array.from({ length: 14 }, (_, i) => `p${i}`), dealerId: "p0" });
    await assertFails(set("alice", { players: [...Array.from({ length: 14 }, (_, i) => `p${i}`), "alice"] }));
  });
  test("the dealer goes on, one round at a time", async () => {
    await on();
    await assertFails(set("host", round()));
    await assertFails(set("alice", round({ round: 4 })));
    await assertFails(set("alice", round({ turnId: "bob" })));
    await assertFails(set("alice", round({ tally: { alice: 1 } })));
    await assertFails(set("alice", { ...round(), sips: false }));
    await assertFails(set("alice", round({ roundAt: inHours(1) })));
    await assertSucceeds(set("alice", round()));
  });
  test("the dealer shows what was counted, once", async () => {
    await on();
    await assertFails(set("host", { phase: "show", tally: { alice: 2 } }));
    await assertFails(set("alice", { phase: "show", tally: { bob: 2 } }));
    await assertFails(set("alice", { phase: "show", tally: { alice: 15 } }));
    await assertFails(set("alice", { phase: "show", tally: { alice: "x".repeat(1000) } }));
    await assertSucceeds(set("alice", { phase: "show", tally: { alice: 2 } }));
    await assertFails(set("alice", { phase: "show", tally: { host: 2 } }));
    await on({ kind: "phone" });
    await assertFails(set("alice", { phase: "show", tally: { a: 1 } }));
    await assertSucceeds(set("alice", { phase: "show", tally: {} }));
  });
  test("truth or dare is for whoever the bottle points at", async () => {
    await on({ kind: "truth", turnId: "host" });
    await assertFails(set("alice", { choice: "truth" }));
    await assertFails(set("host", { choice: "both" }));
    await assertSucceeds(set("host", { choice: "dare" }));
    await assertFails(set("host", { choice: "truth" }));
    await on({ kind: "kings", turnId: "host" });
    await assertFails(set("host", { choice: "dare" }));
  });
  test("an answer is for this round, from the table, and secret", async () => {
    const answer = (uid, x = {}, as = uid) => setDoc(at(uid, `${PATH}/answers/${as}`), { round: 2, choice: "host", at: now(), ...x });
    await on();
    await assertFails(answer("host", {}, "alice"));
    await assertFails(answer("host", { round: 1 }));
    await assertFails(answer("host", { choice: "bob" }));
    await assertFails(answer("host", { choice: "a" }));
    await assertFails(answer("host", { note: "hi" }));
    await assertFails(answer("mallory"));
    await assertSucceeds(answer("host"));
    await assertSucceeds(answer("host", { choice: "alice" }));
    const answers = (uid) => getDocs(collection(db(uid), `${PATH}/answers`));
    await assertSucceeds(answers("alice"));
    // The host of the party plays like everybody else.
    await assertFails(answers("host"));
    await assertSucceeds(getDoc(at("host", `${PATH}/answers/host`)));
    await on({ phase: "show" });
    await assertFails(answer("host"));
    await on({ players: ["alice"] });
    await assertFails(answer("host"));
    await on({ kind: "never" });
    await assertSucceeds(answer("host", { choice: "a" }));
  });
  test("a table is cleared by its dealer, a host, or anyone once it is quiet", async () => {
    await on({ players: ["host"], dealerId: "host" });
    await assertFails(deleteDoc(table("alice")));
    await given({ [PATH]: { roundAt: inHours(-0.2) } });
    await assertFails(deleteDoc(table("mallory")));
    await assertSucceeds(deleteDoc(table("alice")));
    await on({ players: ["alice"] });
    await assertSucceeds(deleteDoc(table("host")));
  });
});

describe("thank-yous", () => {
  const path = (uid, id = "tonight") => `farewells/${id}_${uid}`;
  const farewell = (uid, x = {}, id = "tonight") =>
    ({ eventId: id, userId: uid, note: "Thanks!", deliverAt: inHours(12), ...x });

  test("a guest leaves one, changes it and takes it back; nobody else sees it", async () => {
    await assertSucceeds(getDoc(at("alice", path("alice"))));
    await assertSucceeds(setDoc(at("alice", path("alice")), farewell("alice")));
    await all(["host", "mallory"], (u) => assertFails(getDoc(at(u, path("alice")))));
    await assertFails(getDocs(query(collection(db("host"), "farewells"), where("eventId", "==", "tonight"))));
    await assertSucceeds(updateDoc(at("alice", path("alice")), { note: "Thank you!" }));
    await assertFails(updateDoc(at("alice", path("alice")), { deliverAt: inHours(0) }));
    await assertFails(deleteDoc(at("host", path("alice"))));
    await assertSucceeds(deleteDoc(at("alice", path("alice"))));
  });
  test("whoever was sent home can take it back, but not rewrite it", async () => {
    await given({ [path("bob")]: farewell("bob") }); // Bob isn't on the list
    await assertFails(updateDoc(at("bob", path("bob")), { note: "Something rude" }));
    await assertSucceeds(deleteDoc(at("bob", path("bob"))));
  });
  test("not as someone else, from outside, before the party or days after", async () => {
    await assertFails(setDoc(at("mallory", path("mallory")), farewell("mallory")));
    await assertFails(setDoc(at("mallory", path("alice")), farewell("alice")));
    await assertFails(setDoc(at("alice", path("alice", "rooftop")), farewell("alice", {}, "rooftop")));
    await assertFails(setDoc(at("alice", path("alice", "over")), farewell("alice", {}, "over")));
    await assertFails(setDoc(at("alice", path("alice")), farewell("alice", { note: "" })));
    await assertFails(setDoc(at("alice", path("alice")), farewell("alice", { note: "x".repeat(121) })));
  });
  test("the host reads what was delivered, and answers once", async () => {
    await given({ "events/over/notes/alice": { user: person("alice"), note: "Thanks!", at: inHours(-50), answeredAt: null } });
    const note = (uid) => at(uid, "events/over/notes/alice");
    await assertSucceeds(getDocs(collection(db("host"), "events/over/notes")));
    await all(["alice", "mallory"], (u) => assertFails(getDoc(note(u))));
    await assertFails(updateDoc(note("host"), { note: "x" }));
    await assertSucceeds(updateDoc(note("host"), { answeredAt: now() }));
    await assertFails(updateDoc(note("host"), { answeredAt: now() }));
    await assertFails(setDoc(at("alice", "events/over/notes/bob"), { note: "x" }));
    await assertSucceeds(deleteDoc(note("host")));
  });
});

describe("the note for the neighbours", () => {
  const token = "Abcdefgh1234567890XY";
  const path = `neighbourNotes/${token}`;
  const hang = async (uid, x = {}, { id = token, eventId = "tonight" } = {}) => {
    const { startsAt, endsAt } = (await getDoc(at("host", "events/tonight"))).data();
    const d = db(uid);
    const b = writeBatch(d);
    b.set(doc(d, `neighbourNotes/${id}`), { startsAt, endsAt, answer: null, seenAt: null, mutedUntil: null, closed: false, ...x });
    b.set(doc(d, `neighbourNotes/${id}/private/owner`), { eventId });
    b.set(doc(d, "events/tonight/private/neighbour"), { token: id });
    return b.commit();
  };
  const slot = (shift = 0) => String(Math.floor(Date.now() / 600_000) + shift);
  const signal = (x = {}, s = slot()) =>
    setDoc(doc(signedOut(), `${path}/signals/${s}`), { kind: "bit", at: now(), ...x });
  // The ten minutes may turn between the two clocks: then the next one is right.
  const heard = (x) => signal(x).catch(() => signal(x));

  test("the host hangs it, with the party's own hours and nothing about it", async () => {
    await assertFails(hang("alice"));
    await assertFails(hang("host", { title: "Rooftop" }));
    await assertFails(hang("host", { endsAt: inHours(50) }));
    await assertFails(hang("host", {}, { id: "short" }));
    await assertSucceeds(hang("host"));
    await assertSucceeds(getDoc(at("host", "events/tonight/private/neighbour")));
    await all(["alice", "mallory"], (u) => assertFails(getDoc(at(u, "events/tonight/private/neighbour"))));
  });
  test("a neighbour without an account reads it, and can't find whose it is", async () => {
    await hang("host");
    await assertSucceeds(getDoc(doc(signedOut(), path)));
    await assertFails(getDocs(collection(signedOut(), "neighbourNotes")));
    await assertFails(getDoc(doc(signedOut(), `${path}/private/owner`)));
    await assertFails(updateDoc(doc(signedOut(), path), { closed: true }));
  });
  test("one signal every ten minutes, which may only get louder", async () => {
    await hang("host");
    await assertFails(signal({}, slot(-3)));
    await assertFails(signal({}, slot(3)));
    await assertFails(signal({ kind: "Flat 4, turn it down" }));
    await assertFails(signal({ text: "x" }));
    await assertSucceeds(heard());
    await assertSucceeds(heard({ kind: "far" }));
    await assertFails(signal());
    await assertFails(getDocs(collection(signedOut(), `${path}/signals`)));
    await assertSucceeds(getDocs(collection(db("host"), `${path}/signals`)));
    await assertFails(getDocs(collection(db("alice"), `${path}/signals`)));
  });
  test("a muted or closed note takes no signals", async () => {
    await hang("host");
    await assertSucceeds(updateDoc(at("host", path), { mutedUntil: inHours(0.4) }));
    await assertFails(signal());
    await assertFails(updateDoc(at("host", path), { mutedUntil: inHours(3) }));
    await assertSucceeds(updateDoc(at("host", path), { mutedUntil: null, answer: "down", seenAt: now() }));
    await assertFails(updateDoc(at("host", path), { answer: "Go away" }));
    await assertFails(updateDoc(at("alice", path), { answer: "down" }));
    await assertSucceeds(updateDoc(at("host", path), { closed: true }));
    await assertFails(signal());
    await assertFails(updateDoc(at("host", path), { closed: false }));
  });
});

describe("invitations", () => {
  const code = (x = {}) => ({
    eventId: "secret", kind: "plusOne", fromId: "alice", fromName: "alice", guestId: "g0", label: "Eleni",
    maxUses: 1, usedBy: [], closed: false, expiresAt: inHours(3), createdAt: now(), ...x,
  });
  beforeEach(() => given({ "invites/ABC234": code() }));

  test("who made it and the host see it, a guess doesn't", async () => {
    await all(["alice", "host"], (u) => assertSucceeds(getDoc(at(u, "invites/ABC234"))));
    await all(["mallory", "bob"], (u) => assertFails(getDoc(at(u, "invites/ABC234"))));
    await assertFails(getDoc(at("mallory", "invites/ZZZ999")));
    await assertSucceeds(getDocs(query(collection(db("host"), "invites"), where("eventId", "==", "secret"))));
    await assertSucceeds(getDocs(query(collection(db("alice"), "invites"), where("fromId", "==", "alice"))));
    await assertFails(getDocs(collection(db("mallory"), "invites")));
  });
  test("both close it, for good; nobody makes or uses one by hand", async () => {
    await assertFails(updateDoc(at("mallory", "invites/ABC234"), { closed: true }));
    await assertFails(updateDoc(at("alice", "invites/ABC234"), { maxUses: 10 }));
    await assertFails(updateDoc(at("alice", "invites/ABC234"), { usedBy: ["mallory"] }));
    await assertSucceeds(updateDoc(at("alice", "invites/ABC234"), { closed: true }));
    await assertFails(updateDoc(at("alice", "invites/ABC234"), { closed: false }));
    await assertFails(setDoc(at("host", "invites/NEW234"), code({ fromId: "host" })));
    await assertFails(deleteDoc(at("host", "invites/ABC234")));
  });
});

describe("blocking", () => {
  const block = (by, whom, x = {}) =>
    ({ byId: by, userId: whom, user: person(whom), createdAt: now(), ...x });
  const put = (uid, id, data) => setDoc(at(uid, `blocks/${id}`), data);

  test("you block for yourself, and only you see it", async () => {
    await assertFails(put("mallory", "alice_bob", block("alice", "bob")));
    await assertFails(put("alice", "alice_alice", block("alice", "alice")));
    await assertFails(put("alice", "alice_bob", block("alice", "bob", { user: person("host") })));
    await assertFails(put("alice", "bob_alice", block("alice", "bob")));
    await assertSucceeds(put("alice", "alice_bob", block("alice", "bob")));
    await assertSucceeds(getDocs(query(collection(db("alice"), "blocks"), where("byId", "==", "alice"))));
    await assertFails(getDoc(at("bob", "blocks/alice_bob")));
    await assertFails(getDocs(query(collection(db("bob"), "blocks"), where("userId", "==", "bob"))));
    await assertFails(deleteDoc(at("bob", "blocks/alice_bob")));
    await assertSucceeds(deleteDoc(at("alice", "blocks/alice_bob")));
  });
  test("the blocked person doesn't find the profile or the party", async () => {
    // Also the street of a party whose address is public.
    await assertSucceeds(getDoc(at("mallory", "events/open/private/location")));
    await given({ "blocks/host_mallory": block("host", "mallory") });
    await assertFails(getDoc(at("mallory", "events/open/private/location")));
    await assertFails(getDoc(at("mallory", "users/host")));
    await assertFails(getDoc(at("mallory", "events/rooftop")));
    await assertFails(setDoc(at("mallory", "eventRequests/rooftop_mallory"), request("rooftop", "mallory")));
    await assertSucceeds(getDoc(at("bob", "users/host")));
    await assertSucceeds(getDoc(at("host", "users/mallory")));
  });
  for (const [by, whom] of [["alice", "mallory"], ["mallory", "alice"]])
    test(`after ${by} blocks ${whom}: no messages and no friend requests, either way`, async () => {
      await given({
        [`blocks/${by}_${whom}`]: block(by, whom),
        "chats/dm_alice_mallory": chat(["alice", "mallory"]),
      });
      const send = (uid) =>
        addDoc(collection(db(uid), "chats/dm_alice_mallory/messages"), message(uid, { chatId: "dm_alice_mallory" }));
      await all(["alice", "mallory"], (u) => assertFails(send(u)));
      await assertFails(setDoc(at("mallory", "friends/alice_mallory"), friendship("mallory", "alice")));
      await assertFails(setDoc(at("alice", "friends/alice_mallory"), friendship("alice", "mallory")));
      // What was said stays readable, to report it.
      await assertSucceeds(getDocs(collection(db("alice"), "chats/dm_alice_mallory/messages")));
    });
  test("nobody starts a chat with someone who blocked them", async () => {
    await given({ "blocks/alice_mallory": block("alice", "mallory") });
    await assertFails(setDoc(at("mallory", "chats/dm_alice_mallory"), chat(["alice", "mallory"])));
  });
  test("at a party both still talk to everyone", async () => {
    await given({ "blocks/alice_host": block("alice", "host") });
    await assertSucceeds(addDoc(collection(db("alice"), "chats/event_rooftop/messages"), message("alice")));
  });
  test("the list of hidden people is your own, and the server's to write", async () => {
    await given({ "users/alice/private/hidden": { ids: ["bob"] } });
    await assertSucceeds(getDoc(at("alice", "users/alice/private/hidden")));
    await assertFails(getDoc(at("bob", "users/alice/private/hidden")));
    await assertFails(setDoc(at("alice", "users/alice/private/hidden"), { ids: [] }));
  });
});

describe("pings and the server's own notes", () => {
  const push = (uid, x = {}, of = uid) =>
    setDoc(at(uid, `users/${of}/private/push`), { tokens: ["ExponentPushToken[abc]"], ...x });

  test("your phones and your switches are yours alone", async () => {
    await assertSucceeds(push("alice", { parties: true, requests: false, messages: true }));
    await assertSucceeds(getDoc(at("alice", "users/alice/private/push")));
    await assertFails(getDoc(at("bob", "users/alice/private/push")));
    await assertFails(push("bob", {}, "alice"));
    await assertFails(push("alice", { tokens: Array(11).fill("x") }));
    await assertFails(push("alice", { tokens: [{ a: 1 }] }));
    await assertFails(push("alice", { parties: "yes" }));
    await assertFails(push("alice", { location: "Hidden 1" }));
    await assertSucceeds(deleteDoc(at("alice", "users/alice/private/push")));
  });
  test("nobody reads or writes what only functions keep", async () => {
    const paths = ["pings/tonight", "limits/alice", "cleanups/tonight_door", "nowhere/x", "events/tonight/private/newcomers"];
    await given(Object.fromEntries(paths.map((p) => [p, { eventId: "tonight" }])));
    for (const p of paths)
      await all(["host", "alice"], async (u) => {
        await assertFails(getDoc(at(u, p)));
        await assertFails(setDoc(at(u, p), { eventId: "tonight" }));
      });
  });
});

describe("chats", () => {
  const send = (uid, x) => addDoc(collection(db(uid), "chats/event_rooftop/messages"), message(uid, x));
  const group = (uid) => at(uid, "chats/event_rooftop");
  const hello = (uid) => at(uid, "chats/event_rooftop/messages/hello");

  test("people in a chat read and write it, others don't", async () => {
    const use = async (uid, check) => {
      await check(getDocs(collection(db(uid), "chats/event_rooftop/messages")));
      await check(send(uid));
      await check(send(uid, { type: "image", text: "", mediaUrl: "https://example.com/x.jpg", mediaAspectRatio: 1.5 }));
      await check(send(uid, { replyTo: { messageId: "hello", text: "hi", senderName: "host" } }));
    };
    await use("alice", assertSucceeds);
    await use("mallory", assertFails);
  });
  test("a phone with the older app, which still sends `readBy`, can write", () =>
    assertSucceeds(send("alice", { readBy: ["alice"] })));
  test("P1-26: nobody writes as someone else, or as the host's announcement", async () => {
    await assertFails(addDoc(collection(db("alice"), "chats/event_rooftop/messages"), message("host")));
    await assertFails(send("alice", { sender: face("host") }));
    await assertFails(send("alice", { type: "announcement" }));
    await assertFails(send("alice", { type: "system" }));
  });
  test("P0-4: a malformed or empty message is refused", async () => {
    await assertFails(send("alice", { text: [1] }));
    await assertFails(send("alice", { text: "" }));
    await assertFails(send("alice", { text: "x".repeat(2001) }));
    await assertFails(send("alice", { createdAt: inHours(9) }));
  });
  test("a reaction is your own; another's words and reactions stay", async () => {
    await assertSucceeds(updateDoc(hello("alice"), { "reactions.🔥": ["host", "alice"] }));
    await assertSucceeds(updateDoc(hello("alice"), { "reactions.🔥": ["host"] }));
    await assertSucceeds(updateDoc(hello("alice"), { "reactions.😂": ["alice"] }));
    await assertFails(updateDoc(hello("alice"), { "reactions.🔥": [] }));
    await assertFails(updateDoc(hello("alice"), { "reactions.🎉": ["host"] }));
    await assertFails(updateDoc(hello("alice"), { "reactions.fake": ["alice"] }));
    await assertFails(updateDoc(hello("alice"), { text: "x" }));
    await assertFails(deleteDoc(hello("alice")));
  });
  test("two people start a chat: neither exists yet, then both can open it", async () => {
    await assertSucceeds(getDoc(at("bob", "chats/dm_alice_bob")));
    await assertSucceeds(setDoc(at("bob", "chats/dm_alice_bob"), chat(["alice", "bob"])));
    await assertSucceeds(getDoc(at("alice", "chats/dm_alice_bob")));
    await assertFails(getDoc(at("mallory", "chats/dm_alice_bob")));
  });
  test("P0-5: a stranger can't sit in the place of a chat between two others", async () => {
    const start = (id, ids, x) => assertFails(setDoc(at("mallory", `chats/${id}`), chat(ids, x)));
    await start("dm_alice_bob", ["alice", "mallory"]);
    await start("dm_alice_bob", ["alice", "bob"]);
    await start("dm_mallory_alice", ["mallory", "alice"]);
    // The right place, but under a false name.
    await start("dm_alice_mallory", ["alice", "mallory"], {
      participants: { alice: face("alice"), mallory: face("bob") },
    });
    await assertSucceeds(setDoc(at("mallory", "chats/dm_alice_mallory"), chat(["alice", "mallory"])));
  });
  test("P0-4: a chat without its counters can't be created", async () => {
    const { unread: _gone, ...bad } = chat(["alice", "mallory"]);
    await assertFails(setDoc(at("mallory", "chats/dm_alice_mallory"), bad));
  });
  test("nobody joins a chat by adding themselves", () =>
    assertFails(updateDoc(group("mallory"), { participantIds: ["mallory"] })));
  test("P2-46: reading, typing and muting are for yourself only", async () => {
    await assertSucceeds(updateDoc(group("alice"), { "unread.alice": 0, "readAt.alice": now() }));
    await assertSucceeds(updateDoc(group("alice"), { "typing.alice": now() }));
    await assertSucceeds(updateDoc(group("alice"), { "typing.alice": deleteField() }));
    await assertSucceeds(updateDoc(group("alice"), { mutedBy: ["alice"] }));
    await assertFails(updateDoc(group("alice"), { "unread.host": 0 }));
    await assertFails(updateDoc(group("alice"), { "unread.alice": 50 }));
    await assertFails(updateDoc(group("alice"), { "typing.host": now() }));
    await assertFails(updateDoc(group("alice"), { "readAt.host": now() }));
    await assertFails(updateDoc(group("alice"), { mutedBy: ["alice", "host"] }));
  });
});

describe("photos and stories", () => {
  test("the media wall is for the party's guests", async () => {
    const use = async (uid, check) => {
      await check(getDoc(at(uid, "media/pic")));
      await check(updateDoc(at(uid, "media/pic"), { likedBy: ["host", uid], likeCount: 2 }));
      await check(addDoc(collection(db(uid), "media"), mediaRow(uid)));
    };
    await use("alice", assertSucceeds);
    await use("mallory", assertFails);
  });
  test("a party without photos takes none, not from its host either", async () => {
    await given({ "events/rooftop": { off: ["wall"] } });
    await all(["alice", "host"], (u) => assertFails(addDoc(collection(db(u), "media"), mediaRow(u))));
    await given({ "events/rooftop": { off: ["games", "bell", "knock"] } });
    await assertSucceeds(addDoc(collection(db("alice"), "media"), mediaRow("alice")));
  });
  describe("the album of last time", () => {
    beforeEach(() =>
      env.withSecurityRulesDisabled(async (c) => {
        const d = c.firestore();
        await Promise.all([
          setDoc(doc(d, "media/last"), mediaRow("alice", { eventId: "over" })),
          setDoc(doc(d, "media/last/comments/c"), comment("alice", { mediaId: "last" })),
          setDoc(doc(d, "events/again"), party("host")),
          setDoc(doc(d, "events/bobs"), party("bob")),
          setDoc(doc(d, "eventMembers/again_bob"), row("again", "bob")),
        ]);
      }),
    );
    const open = (to) =>
      env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), "events/over"), { albumOpenTo: to }));
    const look = (uid) => getDocs(query(collection(db(uid), "media"), where("eventId", "==", "over"), limit(60)));

    test("opens to the list of a later party, to look at only", async () => {
      await assertFails(look("bob"));
      for (const list of [["again"], ["bobs", "again"], ["bobs", "secret", "again"]]) {
        await open(list);
        await assertSucceeds(look("bob"));
      }
      await assertSucceeds(getDoc(at("bob", "media/last")));
      await assertSucceeds(getDocs(collection(db("bob"), "media/last/comments")));
      await assertSucceeds(look("alice"));
      await assertFails(look("mallory"));
      await assertFails(updateDoc(at("bob", "media/last"), { likedBy: ["bob"], likeCount: 1 }));
      await assertFails(addDoc(collection(db("bob"), "media/last/comments"), comment("bob", { mediaId: "last" })));
      await assertFails(addDoc(collection(db("bob"), "media"), mediaRow("bob", { eventId: "over" })));
    });
    test("is opened by the server, never by hand", () =>
      all(["host", "alice", "bob"], (u) => assertFails(updateDoc(at(u, "events/over"), { albumOpenTo: ["again"] }))));
  });
  test("P2-46: a like is your own, and the number fits", async () => {
    await assertFails(updateDoc(at("alice", "media/pic"), { likedBy: [], likeCount: 0 }));
    await assertFails(updateDoc(at("alice", "media/pic"), { likedBy: ["host", "bob"], likeCount: 2 }));
    await assertFails(updateDoc(at("alice", "media/pic"), { likedBy: ["host", "alice"], likeCount: 900 }));
    await assertSucceeds(updateDoc(at("host", "media/pic"), { likedBy: [], likeCount: 0 }));
  });
  test("a photo isn't posted in someone else's name, or liked already", async () => {
    const post = (x) => assertFails(addDoc(collection(db("alice"), "media"), mediaRow("alice", x)));
    await post({ owner: person("host") });
    await post({ likedBy: ["alice"], likeCount: 1 });
    await post({ url: "javascript:alert(1)" });
  });
  test("owner and host delete a photo, other people don't", async () => {
    await assertFails(deleteDoc(at("bob", "media/pic")));
    await assertSucceeds(deleteDoc(at("host", "media/pic")));
  });
  test("P1-20: comments are for the party's guests, in their own name", async () => {
    const post = (uid, x) => addDoc(collection(db(uid), "media/pic/comments"), comment(uid, x));
    await assertFails(getDocs(collection(db("mallory"), "media/pic/comments")));
    await assertFails(getDocs(collectionGroup(db("mallory"), "comments")));
    await assertFails(post("mallory"));
    await assertFails(post("host", { user: face("alice") }));
    await assertFails(post("host", { text: "" }));
    await assertSucceeds(getDocs(collection(db("host"), "media/pic/comments")));
    await assertSucceeds(post("host"));
  });
  test("the photo's owner and the host clear away comments", async () => {
    const wipe = (uid) => deleteDoc(at(uid, "media/pic/comments/c1"));
    await assertFails(wipe("mallory"));
    await assertSucceeds(wipe("host"));
    await assertFails(deleteDoc(at("mallory", "media/pic")));
  });
  test("a story is posted by its owner and lasts a day", async () => {
    const post = (uid, x) => addDoc(collection(db(uid), "stories"), story(uid, x));
    await assertSucceeds(post("bob"));
    await assertSucceeds(post("bob", { expiresAt: inHours(24.1) })); // P2-50: a fast clock
    await assertSucceeds(post("alice", { eventId: "rooftop", eventTitle: "Rooftop" }));
    await assertFails(post("bob", { ownerId: "alice" }));
    await assertFails(post("bob", { owner: person("alice") }));
    await assertFails(post("bob", { expiresAt: inHours(48) }));
    await assertFails(post("bob", { eventId: "rooftop", eventTitle: "Rooftop" }));
    // Everybody sees stories, so an invite-only party isn't named in one.
    await given({ "events/rooftop": { visibility: "inviteOnly" } });
    await assertFails(post("alice", { eventId: "rooftop", eventTitle: "Rooftop" }));
    await assertSucceeds(post("alice"));
    const { viewedBy: _gone, ...bad } = story("bob");
    await assertFails(addDoc(collection(db("bob"), "stories"), bad)); // P0-4
  });
  test("P2-46: you can say you saw a story, not that others did or didn't", async () => {
    await assertFails(updateDoc(at("mallory", "stories/s1"), { viewedBy: [] }));
    await assertFails(updateDoc(at("mallory", "stories/s1"), { viewedBy: ["bob", "host"] }));
    await assertSucceeds(updateDoc(at("mallory", "stories/s1"), { viewedBy: ["bob", "mallory"] }));
  });
});

describe("files", () => {
  const wall = "media/rooftop/pic.jpg";
  const private_ = "chatMedia/event_rooftop/1.jpg";

  test("signed-out people get nothing, and nobody uploads as someone else", async () => {
    await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), wall)));
    await assertSucceeds(uploadBytes(ref(files("alice"), "media/rooftop/new.jpg"), ...photo("alice")));
    await assertSucceeds(uploadBytes(ref(files("alice"), "chatMedia/event_rooftop/2.jpg"), ...photo("alice")));
    await assertFails(uploadBytes(ref(files("alice"), "media/rooftop/new2.jpg"), ...photo("bob")));
    await assertFails(uploadBytes(ref(files("mallory"), "users/alice/avatar.jpg"), ...photo("mallory")));
  });
  test("a party's front is a photo or a video, in your own folder", async () => {
    const put = (uid, path, contentType) =>
      uploadBytes(ref(files(uid), path), new Uint8Array([1, 2]), { contentType, customMetadata: { ownerId: uid } });
    await assertSucceeds(put("host", "eventCovers/host/a.jpg", "image/jpeg"));
    await assertSucceeds(put("host", "eventCovers/host/a.mp4", "video/mp4"));
    await assertFails(put("host", "eventCovers/host/a.html", "text/html"));
    await assertFails(put("bob", "eventCovers/host/b.mp4", "video/mp4"));
  });
  test("P0-2: a stranger can't list or download party photos or chat photos", async () => {
    for (const path of [wall, private_]) {
      await assertFails(getBytes(ref(files("mallory"), path)));
      await assertSucceeds(getBytes(ref(files("alice"), path)));
      await assertFails(listAll(ref(files("mallory"), path.slice(0, path.lastIndexOf("/")))));
    }
  });
  test("P0-3: nobody replaces a photo, and only its owner or the host deletes it", async () => {
    for (const uid of ["mallory", "alice", "host"])
      await assertFails(uploadBytes(ref(files(uid), wall), ...photo(uid)));
    await assertFails(uploadBytes(ref(files("mallory"), private_), ...photo("mallory")));
    await assertFails(uploadBytes(ref(files("mallory"), "media/rooftop/x.jpg"), ...photo("mallory")));
    await assertFails(deleteObject(ref(files("mallory"), wall)));
    await assertSucceeds(deleteObject(ref(files("host"), wall)));
  });
});

describe("people", () => {
  const signUp = (uid, x = {}, { handle = uid, account } = {}) => {
    const d = db(uid);
    const b = writeBatch(d);
    if (handle) b.set(doc(d, "handles", handle), { userId: uid, createdAt: now() });
    b.set(doc(d, "users", uid), profile(uid, x));
    if (account) b.set(doc(d, "users", uid, "private/account"), account);
    return b.commit();
  };
  const born = (year) => Timestamp.fromDate(new Date(`${year}-01-01`));
  const thisYear = new Date().getUTCFullYear();

  test("you create your profile together with your handle", async () => {
    await assertSucceeds(signUp("eve"));
    const age = thisYear - 1998;
    await assertSucceeds(signUp("zed", { age }, { account: { birthDate: born(1998) } }));
  });
  test("P1-26: not with a handle, badge, number or age that isn't yours", async () => {
    await assertFails(signUp("eve", { handle: "alice" }, { handle: null }));
    await assertFails(signUp("eve", { handle: "alice" }));
    await assertFails(signUp("eve", { isVerified: true }));
    await assertFails(signUp("eve", { stats: { ...profile("eve").stats, rating: 5 } }));
    await assertFails(signUp("eve", { age: 30 }));
    await assertFails(signUp("eve", { age: 30 }, { account: { birthDate: born(thisYear - 15) } }));
  });
  test("you edit your own profile only, and only what is yours to say", async () => {
    const edit = (uid, x) => updateDoc(at(uid, "users/alice"), x);
    await assertSucceeds(edit("alice", { displayName: "Al", socialLinks: { instagram: "al" }, updatedAt: now() }));
    await assertFails(edit("mallory", { displayName: "x" }));
    await assertFails(edit("alice", { isVerified: true }));
    await assertFails(edit("alice", { "stats.hosted": 50 }));
    await assertFails(edit("alice", { handle: "host" }));
    await assertFails(edit("alice", { age: 44 }));
    await assertFails(edit("alice", { displayName: { a: 1 } }));
  });
  test("P2-43: push tokens and positions can't go on the public profile", async () => {
    await assertFails(updateDoc(at("alice", "users/alice"), { fcmTokens: ["t"] }));
    await assertFails(updateDoc(at("alice", "users/alice"), { lastLocation: { latitude: 1, longitude: 1 } }));
  });
  test("P1-6: a birth date is private, set once, and gives the age", async () => {
    const mine = at("alice", "users/alice/private/account");
    await assertSucceeds(setDoc(mine, { birthDate: born(1990) }));
    await assertSucceeds(updateDoc(at("alice", "users/alice"), { age: thisYear - 1990 }));
    await assertSucceeds(getDoc(mine));
    await assertFails(getDoc(at("mallory", "users/alice/private/account")));
    await assertFails(setDoc(mine, { birthDate: born(1980) }));
    await assertFails(setDoc(at("bob", "users/bob/private/account"), { birthDate: born(thisYear) }));
    await assertFails(setDoc(at("bob", "users/bob/private/account"), { birthDate: born(thisYear - 17) }));
    await assertSucceeds(setDoc(at("bob", "users/bob/private/account"), { birthDate: born(thisYear - 19) }));
  });
  test("P2-43, P2-44: only people who want to be found are listed, a few at a time", async () => {
    const list = (...x) => getDocs(query(collection(db("mallory"), "users"), ...x));
    await assertFails(list());
    await assertFails(list(limit(20)));
    await assertFails(list(where("settings.discoverable", "==", true), limit(500)));
    await assertSucceeds(list(where("settings.discoverable", "==", true), limit(20)));
  });
  test("a taken handle stays taken, and nobody collects handles", async () => {
    await assertFails(setDoc(at("mallory", "handles/alice"), { userId: "mallory" }));
    await assertFails(setDoc(at("mallory", "handles/cool.name"), { userId: "mallory" }));
  });
  test("a friend request has both real names, and one place", async () => {
    const ask = (id, data) => setDoc(at("mallory", `friends/${id}`), data);
    await assertFails(ask("anything", friendship("mallory", "carol")));
    await assertFails(ask("carol_mallory", friendship("carol", "mallory")));
    await assertFails(
      ask("carol_mallory", friendship("mallory", "carol", { users: { mallory: person("bob"), carol: person("carol") } })),
    );
    await assertSucceeds(ask("carol_mallory", friendship("mallory", "carol")));
  });
  test("P2-44: someone who takes no friend requests gets none", async () => {
    await updateDoc(at("carol", "users/carol"), { "settings.allowFriendRequests": false });
    await assertSucceeds(updateDoc(at("carol", "users/carol"), { "settings.quiet": ["memories", "nearby"] }));
    await assertFails(updateDoc(at("carol", "users/carol"), { "settings.quiet": ["answers"] }));
    await assertFails(updateDoc(at("carol", "users/carol"), { "settings.quiet": "memories" }));
    await assertFails(setDoc(at("mallory", "friends/carol_mallory"), friendship("mallory", "carol")));
  });
  test("P2-45: only the person asked accepts, and changes nothing else", async () => {
    const accept = (uid, x = {}) =>
      updateDoc(at(uid, "friends/alice_bob"), { status: "accepted", acceptedAt: now(), ...x });
    await assertFails(accept("alice"));
    await assertFails(accept("mallory"));
    await assertFails(accept("bob", { userIds: ["bob", "carol"] }));
    await assertFails(accept("bob", { requestedBy: "carol" }));
    await assertSucceeds(accept("bob"));
  });
  test("notifications are yours, and only the server makes them", async () => {
    await assertSucceeds(updateDoc(at("alice", "notifications/n1"), { read: true }));
    await assertFails(getDoc(at("bob", "notifications/n1")));
    await assertFails(addDoc(collection(db("bob"), "notifications"), { userId: "alice", read: false }));
  });
  test("reports can be sent and never read back", async () => {
    const report = {
      reporterId: "alice",
      targetType: "user",
      targetId: "bob",
      reason: "spam",
      details: null,
      status: "open",
      createdAt: now(),
    };
    await assertSucceeds(addDoc(collection(db("alice"), "reports"), report));
    await assertSucceeds(addDoc(collection(db("alice"), "reports"), { ...report, targetType: "story" }));
    await assertFails(addDoc(collection(db("alice"), "reports"), { ...report, targetType: "weather" }));
    await assertFails(addDoc(collection(db("alice"), "reports"), { ...report, reporterId: "bob" }));
    await assertFails(addDoc(collection(db("alice"), "reports"), { ...report, targetId: { a: 1 } }));
    await assertFails(getDocs(collection(db("alice"), "reports")));
  });
});
