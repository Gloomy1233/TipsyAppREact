/**
 * The demo city as Firestore documents, for the local emulators: what
 * `scripts/seed-emulator.cjs` writes. Where everything lives: docs/renewal/DATA.md.
 */
import type { DemoDb } from "@/services/api/seed";
import { streetOf } from "@/utils/meetRoom";
import { searchKeys } from "../firebase/functions/src/search";

type Data = Record<string, unknown>;
export type Documents = Map<string, Data>;

/** Fields that hold a moment, and maps that hold one for each person. */
const MOMENTS = new Set([
  "acceptedAt", "answeredAt", "askedAgainAt", "at", "birthDate", "checkedInAt", "closesAt", "createdAt",
  "deliverAt", "endsAt", "expiresAt", "joinedAt", "mutedUntil", "roundAt", "seenAt", "startedAt", "startsAt", "updatedAt",
]);
const MOMENT_MAPS = new Set(["readAt", "typing", "watching"]);

/** Numbers that are moments become timestamps, and what isn't there is left out. */
function stored(value: unknown, toTime: (ms: number) => unknown, isMoment = false): unknown {
  if (typeof value === "number") return isMoment ? toTime(value) : value;
  if (Array.isArray(value)) return value.map((v) => stored(v, toTime));
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .map(([key, v]) => [
        key,
        MOMENT_MAPS.has(key)
          ? Object.fromEntries(Object.entries(v as Data).map(([k, x]) => [k, stored(x, toTime, true)]))
          : stored(v, toTime, MOMENTS.has(key)),
      ]),
  );
}

const without = <T extends object, K extends keyof T>(row: T, ...keys: K[]): Omit<T, K> => {
  const copy = { ...row };
  keys.forEach((key) => delete copy[key]);
  return copy;
};

export function demoDocuments(db: DemoDb, toTime: (ms: number) => unknown): Documents {
  const docs: Documents = new Map();
  const put = (path: string, data: object) => {
    if (docs.has(path)) throw new Error(`Two documents at ${path}`);
    docs.set(path, stored(data, toTime) as Data);
  };

  /** The app finds a chat by its party, or by its two people. */
  const chatId = (id: string) => {
    const chat = db.chats.find((c) => c.id === id);
    if (!chat) return id;
    return chat.type === "dm" ? `dm_${[...chat.participantIds].sort().join("_")}` : `event_${chat.eventId}`;
  };

  // -- people ----------------------------------------------------------------------
  const year = new Date().getUTCFullYear();
  for (const { id, ...user } of db.users) {
    put(`users/${id}`, { ...user, searchKeys: searchKeys(user.displayName, user.handle) });
    put(`handles/${user.handle}`, { userId: id, createdAt: user.createdAt });
    // The demo only knows ages. The date is made up to fit.
    if (user.age !== null) put(`users/${id}/private/account`, { birthDate: Date.UTC(year - user.age, 0, 1) });
    const hidden = db.blocks.flatMap((b) => (b.byId === id ? [b.userId] : b.userId === id ? [b.byId] : []));
    if (hidden.length) put(`users/${id}/private/hidden`, { ids: hidden });
  }
  for (const { id, ...pings } of db.pings) put(`users/${id}/private/push`, pings);
  for (const { id, ...block } of db.blocks) {
    const { displayName, handle, avatarUrl } = db.users.find((u) => u.id === block.userId)!;
    put(`blocks/${id}`, { ...block, user: { displayName, handle, avatarUrl } });
  }
  for (const { id, ...friendship } of db.friendships) put(`friends/${id}`, friendship);
  for (const { id, ...n } of db.notifications) {
    put(`notifications/${id}`, { ...n, data: { ...n.data, ...(n.data.chatId && { chatId: chatId(n.data.chatId) }) } });
  }

  // -- parties -------------------------------------------------------------------------
  for (const { id, ...event } of db.events) {
    const { exact, address, postalCode, ...place } = event.location;
    const members = db.members.filter((m) => m.eventId === id).sort((a, b) => a.joinedAt - b.joinedAt);
    const secret = event.visibility === "private";
    const details = {
      description: event.description,
      rules: event.rules,
      playlistUrl: event.playlistUrl,
      dressCode: event.dressCode,
    };
    put(`events/${id}`, {
      ...without(event, "detailsHidden"),
      ...(secret && { description: "", rules: [], playlistUrl: null, dressCode: null }),
      location: place,
      guestPreview:
        event.visibility === "public"
          ? members.slice(0, 6).map((m) => ({
              displayName: m.user.displayName.split(" ")[0],
              avatarUrl: m.user.avatarUrl,
            }))
          : [],
    });
    put(`events/${id}/private/location`, { exact, address, postalCode });
    if (secret) put(`events/${id}/private/details`, details);
    if (event.status === "live") {
      const here = members.filter((m) => m.checkedInAt);
      const isNew = (userId: string) => db.users.find((u) => u.id === userId)!.stats.attended <= 1;
      const ids = here.map((m) => m.userId).filter(isNew);
      put(`events/${id}/live/now`, { checkedIn: here.length, newHere: ids.length });
      put(`events/${id}/private/newcomers`, { ids });
    }
  }
  for (const { id, guests, ...request } of db.requests) {
    put(`eventRequests/${id}`, {
      ...request,
      guests: guests.map((g) => (g.code ? g : without(g, "code"))),
    });
  }
  for (const { id, ...member } of db.members) {
    put(`eventMembers/${id}`, member.job ? member : without(member, "job"));
  }

  // -- the night ---------------------------------------------------------------------------
  for (const k of db.keys) put(`events/${k.eventId}/keys/${k.userId}`, without(k, "id", "eventId", "userId"));
  for (const { id, ...entry } of db.entries) put(`events/${id}/private/entry`, entry);
  for (const { id, ...door } of db.doors) put(`events/${id}/private/door`, door);
  for (const r of db.rings) put(`events/${r.eventId}/rings/${r.userId}`, without(r, "id", "eventId", "userId"));
  for (const { eventId, userId, by, at } of db.doorAlerts) put(`events/${eventId}/doorAlerts/${userId}`, { by, at });
  for (const i of db.invites) put(`invites/${i.code}`, without(i, "id", "code"));
  for (const { id, ...ending } of db.endings) put(`events/${id}/live/ending`, ending);
  for (const { eventId, userId, optionId, at } of db.songVotes) {
    put(`events/${eventId}/live/ending/votes/${userId}`, { optionId, at });
  }
  for (const { id, ...game } of db.games) put(`events/${id}/live/game`, game);
  for (const { eventId, userId, round, choice, at } of db.gameAnswers) {
    put(`events/${eventId}/live/game/answers/${userId}`, { round, choice, at });
  }
  // The function keeps its room as it is, with plain numbers for times. So it isn't `put`.
  for (const { id, ...room } of db.rooms) {
    docs.set(`events/${id}/private/meet`, { ...room });
    docs.set(`events/${id}/live/street`, { ...streetOf(room) });
    for (const [userId, p] of Object.entries(room.players)) docs.set(`events/${id}/players/${userId}`, without(p, "name", "avatarUrl", "seen"));
    for (const m of Object.values(room.meets)) docs.set(`events/${id}/meets/${m.id}`, { ...m });
  }
  for (const { eventId, ...m } of db.meets) docs.set(`events/${eventId}/meets/${m.id}`, m);
  for (const { id, ...review } of db.reviews) {
    put(`reviews/${id}`, { ...review, hostId: db.events.find((e) => e.id === review.eventId)!.hostId });
  }
  for (const { id, ...record } of db.records) {
    for (const r of db.requests) if (r.userId === id && r.status === "pending") put(`events/${r.eventId}/records/${id}`, record);
  }
  for (const { id, ...farewell } of db.farewells) put(`farewells/${id}`, farewell);
  for (const n of db.farewellNotes) put(`events/${n.eventId}/notes/${n.userId}`, without(n, "id", "eventId"));
  for (const n of db.liftNotes) {
    put(`neighbourNotes/${n.token}`, without(n, "id", "token", "eventId"));
    put(`neighbourNotes/${n.token}/private/owner`, { eventId: n.eventId });
    // The newest one is last.
    docs.set(`events/${n.eventId}/private/neighbour`, { token: n.token });
  }
  for (const { id, token, kind, at } of db.signals) {
    put(`neighbourNotes/${token}/signals/${id.slice(token.length + 1)}`, { kind, at });
  }
  for (const { id, ...item } of db.announcements) put(`events/${item.eventId}/announcements/${id}`, item);
  for (const { id, ...poll } of db.polls) put(`events/${poll.eventId}/polls/${id}`, poll);

  // -- chats, photos, stories -----------------------------------------------------------------
  for (const { id, ...chat } of db.chats) put(`chats/${chatId(id)}`, chat);
  for (const { id, ...message } of db.messages) {
    const chat = chatId(message.chatId);
    put(`chats/${chat}/messages/${id}`, { ...without(message, "pending"), chatId: chat });
  }
  for (const { id, ...item } of db.media) put(`media/${id}`, item);
  for (const { id, ...comment } of db.mediaComments) put(`media/${comment.mediaId}/comments/${id}`, comment);
  for (const { id, ...story } of db.stories) put(`stories/${id}`, story);
  return docs;
}
