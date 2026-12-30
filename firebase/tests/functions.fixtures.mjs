// What the functions tests share: a small party on the local Firestore emulator.
import { beforeEach } from "node:test";
import { createRequire } from "node:module";

process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8188";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { FieldValue, getFirestore, Timestamp } = require("firebase-admin/firestore");

/** A compiled file of the functions. */
export const load = (name) => require(`../functions/lib/${name}.js`);

const hour = 3_600_000;
const inHours = (h) => Timestamp.fromMillis(Date.now() + h * hour);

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

/** Each file has its own project, so they can run at the same time. */
export function start(projectId) {
  initializeApp({ projectId });
  const db = getFirestore();
  const get = async (path) => (await db.doc(path).get()).data();
  /** Every ping that would have gone out. */
  const pushed = [];
  const push = async (ping) => void pushed.push(ping);
  const inbox = async (userId) =>
    (await db.collection("notifications").where("userId", "==", userId).get()).docs.map((d) => d.data().type);

  beforeEach(async () => {
    pushed.length = 0;
    await fetch(`http://127.0.0.1:8188/emulator/v1/projects/${projectId}/databases/(default)/documents`, {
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

  return {
    db, FieldValue, Timestamp, inHours, get, inbox, pushed, push, person, row, ask, party,
    refused: (reason) => (e) => e.reason === reason,
  };
}
