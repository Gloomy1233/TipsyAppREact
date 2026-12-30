import type { Href } from "expo-router";
import { copy } from "@/copy";
import type { Reminder } from "@/services/notifications";
import type { EventRequest, TipsyEvent } from "@/types/models";
import { weekday } from "./datetime";
import { deriveEventState } from "./eventState";
import { jobTimes, keyOpensAt } from "./night";

/** The screen a ping or a piece of news leads to. Built from ids only, because a ping comes from outside. */
export function routeOf(data: Record<string, unknown>): Href | null {
  const id = (key: string) => {
    const value = data[key];
    return typeof value === "string" && /^[\w-]+$/.test(value) ? value : null;
  };
  const eventId = id("eventId");
  const chatId = id("chatId");
  const mediaId = id("mediaId");
  const userId = id("userId");
  if (chatId) return `/chat/${chatId}`;
  if (mediaId) return `/media/${mediaId}${eventId ? `?eventId=${eventId}` : ""}` as Href;
  if (eventId && (id("requestId") || data.type === "newRequest")) return `/event/${eventId}/requests`;
  if (eventId && (data.screen === "live" || data.type === "doorAlert")) return `/event/${eventId}/live`;
  if (eventId && data.type === "farewellNotes") return `/event/${eventId}/notes`;
  if (eventId) return `/event/${eventId}`;
  return userId ? `/user/${userId}` : null;
}

/** "Saturday, Koukaki." All a locked screen says about a party. The server says the same: `dayAndArea`. */
export const dayAndArea = (event: Pick<TipsyEvent, "startsAt" | "timezone" | "location">): string =>
  `${[weekday(event.startsAt, event.timezone), event.location.approx.areaLabel].filter(Boolean).join(", ")}.`;

export const REMIND_BEFORE_MS = 2 * 3_600_000;
export const START = "start:";
export const KEY = "key:";
export const JOB = "job:";
const JOB_BEFORE_MS = 10 * 60_000;
/** iPhones keep 64 for an app, and there are two kinds. The rest is set as these pass. */
const MOST = 30;

const planned = (
  events: TipsyEvent[],
  now: number,
  remind: (e: TipsyEvent) => Omit<Reminder, "data"> & { type: string } | null,
): Reminder[] =>
  events
    .filter((e) => !["ended", "cancelled"].includes(deriveEventState(e, now)))
    .flatMap((e) => {
      const found = remind(e);
      if (!found) return [];
      const { type, ...reminder } = found;
      return [{ ...reminder, data: { eventId: e.id, type } }];
    })
    .filter((r) => r.at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, MOST);

/** What the phone should remind of: every party I'm in that is still to come. */
export const plannedReminders = (events: TipsyEvent[], now = Date.now()): Reminder[] =>
  planned(events, now, (e) => ({
    key: `${START}${e.id}`,
    at: e.startsAt - REMIND_BEFORE_MS,
    title: copy.pings.doorsInTwoHours,
    body: dayAndArea(e),
    type: "eventReminder",
  }));

/** And when a key can be turned. Nobody can answer before that, so it never comes too late. */
export const plannedKeys = (events: TipsyEvent[], now = Date.now()): Reminder[] =>
  planned(events, now, (e) => {
    const at = keyOpensAt(e);
    return at === null
      ? null
      : { key: `${KEY}${e.id}`, at, title: copy.keyHour.stillComing, body: copy.keyHour.sayYesAndTheStreet(dayAndArea(e)), type: "stillComing" };
  });

/** Ten minutes before a job I was given. */
export const plannedJobs = (events: TipsyEvent[], requests: EventRequest[], now = Date.now()): Reminder[] =>
  planned(events, now, (e) => {
    const mine = requests.find((r) => r.eventId === e.id && r.status === "approved" && r.jobGiven);
    const times = mine?.job ? jobTimes(e, mine.job) : null;
    return times
      ? {
          key: `${JOB}${e.id}`,
          at: times.startsAt - JOB_BEFORE_MS,
          title: copy.jobs.inTenMinutes[times.kind],
          body: copy.jobs.askTheHost(e.host.displayName.split(" ")[0]!),
          type: "job",
        }
      : null;
  });
