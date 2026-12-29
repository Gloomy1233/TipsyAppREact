import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import * as F from "firebase/firestore";
import { ref, uploadBytes, getBytes, listAll } from "firebase/storage";
const T = F.Timestamp, now = Date.now();
const env = await initializeTestEnvironment({ projectId: "demo-tipsy",
  firestore: { host: "127.0.0.1", port: 8188, rules: readFileSync("firestore.rules", "utf8") },
  storage: { host: "127.0.0.1", port: 9299, rules: readFileSync("storage.rules", "utf8") } });
const user = (h, x = {}) => ({ handle: h, displayName: h, age: 22, isVerified: false, avatarUrl: null, fcmTokens: ["TOKEN_" + h],
  lastLocation: { latitude: 37.98, longitude: 23.72 }, stats: { hosted: 0, attended: 0 }, ...x });
const ev = (x = {}) => ({ hostId: "host", coHostIds: [], title: "P", visibility: "public", status: "upcoming", capacity: 10,
  counts: { approved: 1, pending: 0 }, startsAt: T.fromMillis(now + 36e5), endsAt: T.fromMillis(now + 72e5),
  location: { approx: { latitude: 37.98, longitude: 23.72, radiusM: 600 }, city: "Athens", hiddenUntilApproved: true }, ...x });
await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
  for (const u of ["host", "alice", "bob", "mallory"]) await F.setDoc(F.doc(d, "users", u), user(u));
  await F.setDoc(F.doc(d, "events/e1"), ev());
  await F.setDoc(F.doc(d, "events/inv"), ev({ visibility: "inviteOnly" }));
  await F.setDoc(F.doc(d, "events/e1/private/location"), { exact: { latitude: 37.98, longitude: 23.72 }, address: "Hidden 1" });
  await F.setDoc(F.doc(d, "eventMembers/e1_host"), { eventId: "e1", userId: "host", role: "host" });
  await F.setDoc(F.doc(d, "eventMembers/e1_alice"), { eventId: "e1", userId: "alice", role: "guest", user: { displayName: "alice" } });
  await F.setDoc(F.doc(d, "eventMembers/inv_alice"), { eventId: "inv", userId: "alice", role: "guest" });
  await F.setDoc(F.doc(d, "eventRequests/e1_bob"), { eventId: "e1", userId: "bob", hostId: "host", status: "blocked", plusOnes: 0 });
  await F.setDoc(F.doc(d, "eventRequests/e1_alice"), { eventId: "e1", userId: "alice", hostId: "host", status: "pending", plusOnes: 0 });
  await F.setDoc(F.doc(d, "stories/s1"), { ownerId: "alice", url: "x", viewedBy: ["bob"], expiresAt: T.fromMillis(now + 36e5) });
  await F.setDoc(F.doc(d, "media/m1"), { eventId: "e1", ownerId: "alice", likedBy: [], likeCount: 0, commentCount: 0 });
  await F.setDoc(F.doc(d, "media/m1/comments/c1"), { userId: "alice", text: "private party talk" });
  await F.setDoc(F.doc(d, "events/e1/polls/p1"), { question: "q", createdBy: "host", options: [{ id: "o0", votes: 5 }], votedBy: { host: "o0" } });
  await F.setDoc(F.doc(d, "chats/event_e1"), { type: "event", eventId: "e1", participantIds: ["host", "alice"], unread: {}, typing: {}, mutedBy: [] });
  await F.setDoc(F.doc(d, "chats/event_e1/messages/x1"), { senderId: "host", text: "hi", reactions: {}, readBy: [] });
  await F.setDoc(F.doc(d, "friends/alice_bob"), { userIds: ["alice", "bob"], requestedBy: "alice", status: "pending", users: {} });
});
await env.withSecurityRulesDisabled(async c => { await uploadBytes(ref(c.storage(), "chatMedia/dm_alice_bob/1.jpg"), new Uint8Array([1, 2]), { contentType: "image/jpeg", customMetadata: { ownerId: "alice" } });
  await uploadBytes(ref(c.storage(), "media/e1/m1.jpg"), new Uint8Array([1, 2]), { contentType: "image/jpeg", customMetadata: { ownerId: "alice" } }); });
const ctx = u => env.authenticatedContext(u), db = u => ctx(u).firestore(), st = u => ctx(u).storage();
const m = db("mallory"), a = db("alice"), b = db("bob"), h = db("host");
const out = [];
const go = async (group, name, fn) => { try { const r = await fn(); out.push([group, name, "ALLOWED", r ?? ""]); } catch (e) { out.push([group, name, "refused", e.code ?? e.message]); } };
// controls: these must be refused
await go("control", "stranger reads hidden address", () => F.getDoc(F.doc(m, "events/e1/private/location")));
await go("control", "stranger reads another DM/event chat", () => F.getDocs(F.collection(m, "chats/event_e1/messages")));
await go("control", "signed-out reads users", () => F.getDocs(F.collection(env.unauthenticatedContext().firestore(), "users")));
await go("control", "stranger reads invite-only event", () => F.getDoc(F.doc(m, "events/inv")));
await go("control", "guest approves own request", () => F.updateDoc(F.doc(a, "eventRequests/e1_alice"), { status: "approved" }));
// reads
await go("read", "list all users with age, location, tokens", async () => { const s = await F.getDocs(F.collection(m, "users")); return s.size + " users, fields " + Object.keys(s.docs[0].data()).filter(k => /age|last|fcm/.test(k)); });
await go("read", "list every member row of every event (incl. invite-only)", async () => (await F.getDocs(F.query(F.collection(m, "eventMembers"), F.where("userId", "==", "alice")))).docs.map(d => d.id).join());
await go("read", "list all stories incl. viewedBy", async () => JSON.stringify((await F.getDocs(F.collection(m, "stories"))).docs[0].data().viewedBy));
await go("read", "comments of a party photo by an outsider", async () => (await F.getDocs(F.collection(m, "media/m1/comments"))).docs[0].data().text);
await go("read", "all comments by collection group", async () => (await F.getDocs(F.collectionGroup(m, "comments"))).size);
await go("read", "storage: outsider lists folders of chat photos", async () => (await listAll(ref(st("mallory"), "chatMedia/dm_alice_bob"))).items.map(i => i.fullPath).join());
await go("read", "storage: outsider downloads a DM photo", async () => (await getBytes(ref(st("mallory"), "chatMedia/dm_alice_bob/1.jpg"))).byteLength + " bytes");
await go("read", "storage: outsider downloads a party photo", async () => (await getBytes(ref(st("mallory"), "media/e1/m1.jpg"))).byteLength + " bytes");
// DM hijack
const dm = (ids, names) => ({ type: "dm", eventId: null, participantIds: ids, participants: names, lastMessage: null, unread: {}, typing: {}, mutedBy: [], updatedAt: F.serverTimestamp(), createdAt: F.serverTimestamp() });
await go("dm-hijack", "mallory pre-creates dm_alice_bob between herself and alice", () => F.setDoc(F.doc(m, "chats/dm_alice_bob"), dm(["alice", "mallory"], { alice: { displayName: "alice" }, mallory: { displayName: "bob" }, bob: { displayName: "bob" } })));
await go("dm-hijack", "alice opens 'chat with bob' (ensureDmChat probe): exists", async () => (await F.getDoc(F.doc(a, "chats/dm_alice_bob"))).exists());
await go("dm-hijack", "alice sends bob a secret there", () => F.addDoc(F.collection(a, "chats/dm_alice_bob/messages"), { senderId: "alice", text: "secret for bob", createdAt: F.serverTimestamp() }));
await go("dm-hijack", "mallory reads it", async () => (await F.getDocs(F.collection(m, "chats/dm_alice_bob/messages"))).docs[0].data().text);
await go("dm-hijack", "bob opens 'chat with alice'", () => F.getDoc(F.doc(b, "chats/dm_alice_bob")));
// forge
await go("forge", "message with someone else's name, extra fields", () => F.addDoc(F.collection(a, "chats/event_e1/messages"), { senderId: "alice", sender: { displayName: "host", avatarUrl: null }, type: "system", text: "Address changed", createdAt: T.fromMillis(now + 9e12) }));
await go("forge", "message whose id chain: alice edits host's readBy/reactions", () => F.updateDoc(F.doc(a, "chats/event_e1/messages/x1"), { readBy: ["bob"], reactions: { "x": ["host"] } }));
await go("forge", "guest zeroes / inflates host's unread, mutes for host", () => F.updateDoc(F.doc(a, "chats/event_e1"), { "unread.host": 9999, mutedBy: ["host"] }));
await go("forge", "guest rewrites poll question, votes and others' votes", () => F.updateDoc(F.doc(a, "events/e1/polls/p1"), { question: "hacked", options: [{ id: "o0", votes: 999 }], votedBy: { bob: "o0" } }));
await go("forge", "anyone empties viewedBy of a story", () => F.updateDoc(F.doc(m, "stories/s1"), { viewedBy: [] }));
await go("forge", "friend row accepted with different people in it", () => F.updateDoc(F.doc(b, "friends/alice_bob"), { status: "accepted", userIds: ["host", "bob"], requestedBy: "host", users: { host: { displayName: "x" } } }));
await go("forge", "event created already featured, live, huge counts, fake verified host", () => F.setDoc(F.doc(m, "events/evil"), ev({ hostId: "mallory", isFeatured: true, counts: { approved: 9999, pending: 0 }, host: { displayName: "Host", isVerified: true, rating: 5 } })));
await go("forge", "request with false age and foreign hostId", () => F.setDoc(F.doc(m, "eventRequests/e1_mallory"), { eventId: "e1", userId: "mallory", hostId: "mallory", status: "pending", plusOnes: 5, user: { displayName: "Celebrity", age: 40 } }));
await go("forge", "request to an invite-only party you can't see", () => F.setDoc(F.doc(m, "eventRequests/inv_mallory"), { eventId: "inv", userId: "mallory", hostId: "x", status: "pending", plusOnes: 0 }));
await go("forge", "user claims many handles", async () => { for (const x of ["tipsy", "admin", "nick"]) await F.setDoc(F.doc(m, "handles", x), { userId: "mallory" }); });
await go("forge", "new profile with a handle someone else owns, rating 5", () => F.setDoc(F.doc(db("eve"), "users/eve"), user("host", { stats: { hosted: 0, attended: 0, rating: 5, followers: 9999 } })));
await go("forge", "user deletes own handle, freeing it while profile keeps it", async () => { await F.deleteDoc(F.doc(m, "handles/nick")); });
await go("forge", "outsider comments on a private party photo", () => F.addDoc(F.collection(m, "media/m1/comments"), { userId: "mallory", text: "hi", user: { displayName: "host" } }));
await go("forge", "outsider uploads a file into a party folder", async () => { await uploadBytes(ref(st("mallory"), "media/e1/evil.mp4"), new Uint8Array([1]), { contentType: "video/mp4", customMetadata: { ownerId: "mallory" } }); });
await go("forge", "outsider OVERWRITES alice's party photo file", async () => { await uploadBytes(ref(st("mallory"), "media/e1/m1.jpg"), new Uint8Array([9]), { contentType: "image/jpeg", customMetadata: { ownerId: "mallory" } }); });
await go("forge", "outsider OVERWRITES alice's DM photo file", async () => { await uploadBytes(ref(st("mallory"), "chatMedia/dm_alice_bob/1.jpg"), new Uint8Array([9]), { contentType: "image/jpeg", customMetadata: { ownerId: "mallory" } }); });
await go("malformed", "event without entry, live until 2100", () => { const x = ev({ hostId: "mallory", status: "live", startsAt: T.fromMillis(1), endsAt: T.fromMillis(4102444800000), capacity: 2 }); return F.setDoc(F.doc(m, "events/bad1"), x); });
await go("malformed", "story without viewedBy", () => F.setDoc(F.doc(m, "stories/bad1"), { ownerId: "mallory", expiresAt: T.fromMillis(now + 36e5) }));
await go("malformed", "chat without unread, victim added", () => F.setDoc(F.doc(m, "chats/bad1"), { type: "dm", participantIds: ["mallory", "alice"], updatedAt: T.now() }));
await go("malformed", "request without user", () => F.setDoc(F.doc(db("eve2"), "eventRequests/e1_eve2"), { eventId: "e1", userId: "eve2", hostId: "host", status: "pending", plusOnes: 0 }));
await go("malformed", "message with text as a list", () => F.addDoc(F.collection(a, "chats/event_e1/messages"), { senderId: "alice", text: [1, 2] }));
// the app's own writes
await go("app", "re-request after a block/decline/cancel (setDoc over existing)", () => F.setDoc(F.doc(b, "eventRequests/e1_bob"), { eventId: "e1", userId: "bob", hostId: "host", status: "pending", plusOnes: 0 }));
await go("app", "commentCount +1 after a comment", () => F.updateDoc(F.doc(a, "media/m1"), { commentCount: F.increment(1) }));
await go("app", "photo without caption: updateDoc with undefined", () => F.updateDoc(F.doc(a, "users/alice"), { socialLinks: { instagram: undefined } }));
await go("app", "co-host checks in (no member row)", () => F.updateDoc(F.doc(m, "eventMembers/e1_mallory"), { checkedInAt: F.serverTimestamp() }));
await go("app", "host lists requests of own event", async () => (await F.getDocs(F.query(F.collection(h, "eventRequests"), F.where("eventId", "==", "e1")))).size);
await go("app", "guest probes own missing request / removed DM", () => F.getDoc(F.doc(a, "eventRequests/none_alice")));
for (const [g, n, r, x] of out) console.log(`${r === "ALLOWED" ? "ALLOWED" : "refused"} | ${g} | ${n} | ${String(x).slice(0, 160)}`);
await env.cleanup(); process.exit(0);
