/** Rows in Settings that start the other person's half of a night, so one phone can show both. Demo only. */
import { tallyOf, winnerOf } from "@/utils/night";
import { ROOFTOP_ENDING } from "./seed/keys";
import type { DemoTools } from "./demoFeatures";

export const KNOCK_PARTY = "e_host_live";
export const ENDING_PARTY = "e_rooftop_live";
const KNOCKS = [[350, 175, 175, 350, 700, 350], [200, 200, 600], null];
const SONG_MS = 40_000;

export function createDemoTricks(t: Pick<DemoTools, "db" | "notify">) {
  return {
    /** The next guest who isn't in yet rings downstairs. Null once everybody has. */
    knock(): string | null {
      const { rings, members, events, users } = t.db();
      if (!events.some((e) => e.id === KNOCK_PARTY && e.status === "live")) return null;
      const rang = rings.filter((r) => r.eventId === KNOCK_PARTY);
      const next = members.find(
        (m) => m.eventId === KNOCK_PARTY && m.role === "guest" && !m.checkedInAt && !rang.some((r) => r.userId === m.userId),
      );
      if (!next) return null;
      rings.push({
        id: `${KNOCK_PARTY}_${next.userId}`,
        eventId: KNOCK_PARTY,
        userId: next.userId,
        plusOnes: 0,
        knock: KNOCKS[rang.length % KNOCKS.length] ?? null,
        at: Date.now(),
        count: 1,
        status: "waiting",
        takenBy: null,
      });
      t.notify("door");
      return users.find((u) => u.id === next.userId)?.displayName ?? "";
    },

    /** Maria says "three songs left", and plays them. False if she already did. */
    ending(): boolean {
      const { endings, events } = t.db();
      const open = events.some((e) => e.id === ENDING_PARTY && e.status === "live");
      if (!open || endings.some((e) => e.id === ENDING_PARTY)) return false;
      const startedAt = Date.now();
      endings.push({
        id: ENDING_PARTY,
        songsLeft: 3,
        ...ROOFTOP_ENDING,
        tally: {},
        winnerId: null,
        startedAt,
      });
      t.notify("ending");
      [1, 2, 3].forEach((played) =>
        setTimeout(() => {
          // Not if the city was started again in the meantime.
          const ending = t.db().endings.find((e) => e.id === ENDING_PARTY && e.startedAt === startedAt);
          if (!ending) return;
          ending.songsLeft = 3 - played;
          if (played === 2) {
            ending.tally = tallyOf(ending, t.db().songVotes.filter((v) => v.eventId === ENDING_PARTY));
            ending.winnerId = winnerOf(ending.options, ending.tally);
          }
          t.notify("ending");
        }, played * SONG_MS),
      );
      return true;
    },
  };
}
