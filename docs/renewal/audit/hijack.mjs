import * as F from "firebase/firestore"; import { as, party } from "./seed.mjs";
const mode = process.argv[2], m = await as("mallory"), alex = await as("alex"), ben = await as("ben"), d = F.doc;
if (mode === "dm") { const [lo, hi] = [alex.uid, ben.uid].sort(), id = `dm_${lo}_${hi}`;
  await F.setDoc(d(m.db, "chats", id), { type: "dm", eventId: null, name: null, photoUrl: null, participantIds: [alex.uid, m.uid], participants: { [alex.uid]: { displayName: "Alex", avatarUrl: null }, [m.uid]: { displayName: "Ben", avatarUrl: null } }, lastMessage: null, unread: {}, typing: {}, mutedBy: [], createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp() });
  console.log("created", id, "| ben", ben.uid); }
if (mode === "read") { const [lo, hi] = [alex.uid, ben.uid].sort(); const q = await F.getDocs(F.collection(m.db, "chats", `dm_${lo}_${hi}`, "messages")); console.log("mallory reads:", q.docs.map(x => x.data().text));
  try { await F.getDoc(d(ben.db, "chats", `dm_${lo}_${hi}`)); console.log("ben can open it"); } catch (e) { console.log("ben:", e.code); } }
if (mode === "crash") { const x = party(m, { status: "live", capacity: 2, startsAt: F.Timestamp.fromMillis(Date.now() - 36e5), endsAt: F.Timestamp.fromMillis(4102444800000), title: "x" }); delete x.entry; await F.setDoc(d(m.db, "events", "nofields"), x); console.log("malformed event created by an ordinary account"); }
process.exit(0);
