import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import calendar from "dayjs/plugin/calendar";
import utc from "dayjs/plugin/utc";

dayjs.extend(relativeTime);
dayjs.extend(calendar);
dayjs.extend(utc);

const clocks = new Map<string, Intl.DateTimeFormat>();

/**
 * Minutes `zone` is ahead of UTC at that moment. Not dayjs' own timezone plugin:
 * it reads back a written date, which Android's JavaScript engine gets wrong.
 */
const offsetOf = (ms: number, zone: string): number => {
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
    : `${zone.split("/").pop()!.replace(/_/g, " ")} time`;

export const fromNow = (ms: number) => dayjs(ms).fromNow();

export const shortTime = (ms: number) => dayjs(ms).format("HH:mm");

export const eventDate = (ms: number, zone?: string) =>
  at(ms, zone).calendar(at(Date.now(), zone), {
    sameDay: "[Today] · HH:mm",
    nextDay: "[Tomorrow] · HH:mm",
    nextWeek: "ddd D MMM · HH:mm",
    lastDay: "[Yesterday] · HH:mm",
    lastWeek: "ddd D MMM · HH:mm",
    sameElse: "ddd D MMM · HH:mm",
  });

export const eventDateRange = (startMs: number, endMs: number, zone?: string) => {
  const start = at(startMs, zone);
  const end = at(endMs, zone);
  if (start.isSame(end, "day")) {
    return `${start.format("ddd D MMM")} · ${start.format("HH:mm")}–${end.format("HH:mm")}`;
  }
  return `${start.format("D MMM HH:mm")} → ${end.format("D MMM HH:mm")}`;
};

export const dayLabel = (ms: number, zone?: string) => {
  const d = at(ms, zone);
  const now = at(Date.now(), zone);
  if (d.isSame(now, "day")) return "Today";
  if (d.isSame(now.add(1, "day"), "day")) return "Tomorrow";
  return d.format("dddd, D MMMM");
};

export const chatTimestamp = (ms: number) => {
  const d = dayjs(ms);
  if (d.isSame(dayjs(), "day")) return d.format("HH:mm");
  if (d.isSame(dayjs().subtract(1, "day"), "day")) return "Yesterday";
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
