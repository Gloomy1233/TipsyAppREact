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
    return b.commit();
  };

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
