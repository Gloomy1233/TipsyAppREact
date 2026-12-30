import type { Href } from "expo-router";
import { copy } from "@/copy";
import type { Reminder } from "@/services/notifications";
import type { TipsyEvent } from "@/types/models";
import { weekday } from "./datetime";
import { deriveEventState } from "./eventState";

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
  if (eventId && data.screen === "live") return `/event/${eventId}/live`;
  if (eventId) return `/event/${eventId}`;
  return userId ? `/user/${userId}` : null;
}

/** "Saturday, Koukaki." All a locked screen says about a party. The server says the same: `dayAndArea`. */
export const dayAndArea = (event: Pick<TipsyEvent, "startsAt" | "timezone" | "location">): string =>
  `${[weekday(event.startsAt, event.timezone), event.location.approx.areaLabel].filter(Boolean).join(", ")}.`;

export const REMIND_BEFORE_MS = 2 * 3_600_000;
export const START = "start:";
/** iPhones keep 64 for an app. The rest is set as these pass. */
const MOST = 30;

/** What the phone should remind of: every party I'm in that is still to come. */
export const plannedReminders = (events: TipsyEvent[], now = Date.now()): Reminder[] =>
  events
    .filter((e) => !["ended", "cancelled"].includes(deriveEventState(e, now)))
    .map((e) => ({
      key: `${START}${e.id}`,
      at: e.startsAt - REMIND_BEFORE_MS,
      title: copy.pings.doorsInTwoHours,
      body: dayAndArea(e),
      data: { eventId: e.id, type: "eventReminder" },
    }))
    .filter((r) => r.at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, MOST);
