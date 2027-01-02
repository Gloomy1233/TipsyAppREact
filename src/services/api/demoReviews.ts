/** Reviews and "shows up" on the demo backend. Refuses what the function refuses. */
import { canReview, GOOD_MAX, knewBefore, REVIEW_MS } from "@/utils/reviews";
import { deriveEventState } from "@/utils/eventState";
import { refuse, type DemoTools } from "./demoFeatures";
import type { ReviewApi } from "./featureTypes";

type Listen = (topics: ("requests" | "members")[], allowed: () => boolean, send: () => void, onError?: (error: Error) => void) => () => void;

export function createDemoReviews(t: DemoTools, listen: Listen): ReviewApi {
  const idOf = (eventId: string, userId: string) => `${eventId}_${userId}`;
  return {
    async getMyReview(eventId, userId) {
      const row = t.db().reviews.find((r) => r.id === idOf(eventId, userId));
      return row ? { again: row.again, good: row.good, at: row.at } : null;
    },

    async reviewParty(eventId, userId, { again, good }) {
      await t.wait();
      const db = t.db();
      const event = t.eventOf(eventId);
      if (!event) throw refuse("no-event");
      const member = db.members.find((m) => m.id === idOf(eventId, userId)) ?? null;
      const friendship = db.friendships.find((f) => f.userIds.includes(userId) && f.userIds.includes(event.hostId));
      if (!canReview(event, member, friendship, Date.now())) {
        if (!member?.checkedInAt || t.isHost(event, userId)) throw refuse("review-not-there");
        if (event.status === "cancelled" || deriveEventState(event) !== "ended") throw refuse("review-early");
        if (Date.now() > event.endsAt + REVIEW_MS) throw refuse("review-late");
        if (knewBefore(friendship, event)) throw refuse("review-friend");
        throw refuse("bad-request");
      }
      const id = idOf(eventId, userId);
      db.reviews = [...db.reviews.filter((r) => r.id !== id), { id, eventId, userId, again, good: good.slice(0, GOOD_MAX), at: Date.now() }];
      t.notify("members");
    },

    subscribeRecords(eventId, cb, onError) {
      const hosting = () => {
        const event = t.eventOf(eventId);
        return !!event && t.isHost(event, t.me());
      };
      const send = () => {
        const db = t.db();
        const asking = db.requests.filter((r) => r.eventId === eventId).map((r) => r.userId);
        cb(
          Object.fromEntries(
            asking.map((userId) => {
              const was = db.members.flatMap((m) => {
                if (m.userId !== userId || m.role !== "guest" || m.eventId === eventId) return [];
                const party = t.eventOf(m.eventId);
                if (!party || deriveEventState(party) !== "ended") return [];
                if (m.checkedInAt) return [true];
                const all = db.members.filter((x) => x.eventId === m.eventId);
                const here = all.filter((x) => x.checkedInAt).length;
                return here >= 3 && here * 2 >= all.length ? [false] : [];
              });
              const more = db.records.find((r) => r.id === userId);
              return [userId, { came: was.filter(Boolean).length + (more?.came ?? 0), of: was.length + (more?.of ?? 0) }];
            }),
          ),
        );
      };
      return listen(["requests", "members"], hosting, send, onError);
    },
  };
}
