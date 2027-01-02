import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import calendar from "dayjs/plugin/calendar";
import utc from "dayjs/plugin/utc";
import { copy } from "@/copy";
import type { TipsyEvent } from "@/types/models";

dayjs.extend(relativeTime);
dayjs.extend(calendar);
dayjs.extend(utc);

const clocks = new Map<string, Intl.DateTimeFormat>();

/**
 * Minutes `zone` is ahead of UTC at that moment. Not dayjs' own timezone plugin:
 * it reads back a written date, which Android's JavaScript engine gets wrong.
 */
export const offsetOf = (ms: number, zone: string): number => {
  let clock = clocks.get(zone);
  if (!clock) {
    clock = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    });
    clocks.set(zone, clock);
  }
  const parts = clock.formatToParts(ms);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const there = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
  return Math.round((there - ms) / 60_000);
};

/**
 * A moment on the clock of `zone`, or of this phone. A party's times are the
 * times at the party, wherever you read them.
 */
const at = (ms: number, zone?: string) => {
  const here = dayjs(ms);
  if (!zone) return here;
  try {
    const offset = offsetOf(ms, zone);
    return Number.isNaN(offset) || offset === here.utcOffset() ? here : here.utcOffset(offset);
  } catch {
    // An event can name a zone this phone doesn't know.
    return here;
  }
};

/** "Athens time" when the party's clock differs from this phone's, otherwise null. */
export const zoneNote = (ms: number, zone: string): string | null =>
  at(ms, zone).utcOffset() === dayjs(ms).utcOffset()
    ? null
    : copy.when.time(zone.split("/").pop()!.replace(/_/g, " "));

/** How long ago. The server's clock may run ahead of ours: what just happened is never "in a few seconds". */
export const fromNow = (ms: number) => dayjs(Math.min(ms, Date.now())).fromNow();

export const shortTime = (ms: number) => dayjs(ms).format("HH:mm");

export const eventDate = (ms: number, zone?: string) =>
  at(ms, zone).calendar(at(Date.now(), zone), {
    sameDay: "[Today], HH:mm",
    nextDay: "[Tomorrow], HH:mm",
    nextWeek: "ddd D MMM, HH:mm",
    lastDay: "[Yesterday], HH:mm",
    lastWeek: "ddd D MMM, HH:mm",
    sameElse: "ddd D MMM, HH:mm",
  });

/** When a party is, in a list. Once it is on, when it ends says more than when it began. */
export const whenOf = ({ startsAt, endsAt, timezone }: Pick<TipsyEvent, "startsAt" | "endsAt" | "timezone">, now = Date.now()) =>
  now >= startsAt && now < endsAt
    ? copy.when.until(endsAt - now < 20 * 3_600_000 ? at(endsAt, timezone).format("HH:mm") : at(endsAt, timezone).format("ddd HH:mm"))
    : eventDate(startsAt, timezone);

/** The same words as a line of their own. */
export const sentence = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** Inside a sentence: "today at 17:00", "Saturday at 17:00", and with the date when it is further away. */
export const dayAndTime = (ms: number, zone?: string) =>
  at(ms, zone).calendar(at(Date.now(), zone), {
    sameDay: "[today at] HH:mm",
    nextDay: "[tomorrow at] HH:mm",
    nextWeek: "dddd [at] HH:mm",
    lastDay: "[yesterday at] HH:mm",
    lastWeek: "ddd D MMM [at] HH:mm",
    sameElse: "ddd D MMM [at] HH:mm",
  });

/** Never "tomorrow": for text that is read days later. */
export const fullDate = (ms: number, zone?: string) => at(ms, zone).format("ddd D MMM, HH:mm");

export const weekday = (ms: number, zone?: string) => at(ms, zone).format("dddd");

/** "22:00–03:00". A night that ends in the morning is still one night, a weekend away says when it ends. */
export const eventHours = (startMs: number, endMs: number, zone?: string) => {
  const from = at(startMs, zone).format("HH:mm");
  const end = at(endMs, zone);
  return endMs - startMs < 86_400_000
    ? `${from}–${end.format("HH:mm")}`
    : `${from} to ${end.format("ddd D MMM, HH:mm")}`;
};

export const dayLabel = (ms: number, zone?: string) => {
  const d = at(ms, zone);
  const now = at(Date.now(), zone);
  if (d.isSame(now, "day")) return copy.when.today;
  if (d.isSame(now.add(1, "day"), "day")) return copy.when.tomorrow;
  return d.format("dddd, D MMMM");
};

export const chatTimestamp = (ms: number) => {
  const d = dayjs(ms);
  if (d.isSame(dayjs(), "day")) return d.format("HH:mm");
  if (d.isSame(dayjs().subtract(1, "day"), "day")) return copy.when.yesterday;
  if (d.isAfter(dayjs().subtract(7, "day"))) return d.format("ddd");
  return d.format("D/M/YY");
};

export const countdownParts = (targetMs: number, now: number = Date.now()) => {
  const diff = Math.max(0, targetMs - now);
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  return { days, hours, minutes, seconds, done: diff === 0 };
};
