// Local people and parties, made through the same client SDK and rules the app uses.
import { initializeApp, deleteApp } from "firebase/app";
import * as A from "firebase/auth"; import * as F from "firebase/firestore";
const T = F.Timestamp, now = Date.now();
export async function as(name) { const app = initializeApp({ apiKey: "demo", projectId: "demo-tipsy", appId: "d" }, name + Math.random());
  const auth = A.getAuth(app); A.connectAuthEmulator(auth, "http://127.0.0.1:9399", { disableWarnings: true });
  const db = F.getFirestore(app); F.connectFirestoreEmulator(db, "127.0.0.1", 8188);
  const email = `${name}@test.local`, pw = "party-night-1"; let c;
  try { c = await A.signInWithEmailAndPassword(auth, email, pw); } catch { c = await A.createUserWithEmailAndPassword(auth, email, pw); }
  const uid = c.user.uid; const p = F.doc(db, "users", uid);
  if (!(await F.getDoc(p)).exists()) await F.setDoc(p, { handle: name, displayName: name[0].toUpperCase() + name.slice(1), bio: "", avatarUrl: null, coverUrl: null, role: "both", age: 22, interests: [], socialLinks: {}, isVerified: false,
    stats: { hosted: 0, attended: 0, followers: 0, following: 0, rating: 0, ratingCount: 0 }, lastLocation: null, settings: { discoverable: true, showDistance: true, allowFriendRequests: true, pushEnabled: true }, createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp() });
  return { uid, db }; }
export const party = (host, x = {}) => ({ hostId: host.uid, host: { displayName: "Hana", handle: "hana", avatarUrl: null, isVerified: false, rating: 0 }, title: "Rooftop Test Party", description: "Local test", category: "rooftop", coverUrl: null, gallery: [],
  startsAt: T.fromMillis(now + 3 * 36e5), endsAt: T.fromMillis(now + 8 * 36e5), timezone: "Europe/Athens", capacity: 2, counts: { approved: 1, pending: 0, interested: 0, media: 0 }, minAge: 18, maxAge: null, rules: [], amenities: [], music: ["house"], playlistUrl: null, dressCode: null,
  entry: { type: "free", price: null, currency: "EUR" }, visibility: "public", status: "upcoming", location: { approx: { latitude: 37.98, longitude: 23.72, radiusM: 600, areaLabel: "Center" }, city: "Athens", hiddenUntilApproved: true }, coHostIds: [], tags: [], isFeatured: false, createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp(), ...x });
if (process.argv[1].endsWith("seed.mjs")) {
  const [hana, alex, ben] = [await as("hana"), await as("alex"), await as("ben")];
  const id = "party1", b = F.writeBatch(hana.db);
  b.set(F.doc(hana.db, "events", id), party(hana));
  b.set(F.doc(hana.db, "events", id, "private/location"), { exact: { latitude: 37.98, longitude: 23.72 }, address: "1 Hidden St", postalCode: null });
  b.set(F.doc(hana.db, "eventMembers", `${id}_${hana.uid}`), { eventId: id, userId: hana.uid, role: "host", user: { displayName: "Hana", handle: "hana", avatarUrl: null }, checkedInAt: null, joinedAt: F.serverTimestamp() });
  b.set(F.doc(hana.db, "chats", `event_${id}`), { type: "event", eventId: id, name: "Rooftop Test Party", photoUrl: null, participantIds: [hana.uid], participants: {}, lastMessage: null, unread: {}, typing: {}, mutedBy: [], createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp() });
  await b.commit(); console.log(JSON.stringify({ hana: hana.uid, alex: alex.uid, ben: ben.uid })); process.exit(0); }
