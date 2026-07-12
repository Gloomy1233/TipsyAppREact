import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import calendar from "dayjs/plugin/calendar";

dayjs.extend(relativeTime);
dayjs.extend(calendar);

export const fromNow = (ms: number) => dayjs(ms).fromNow();

export const shortTime = (ms: number) => dayjs(ms).format("HH:mm");

export const eventDate = (ms: number) =>
  dayjs(ms).calendar(undefined, {
    sameDay: "[Today] · HH:mm",
    nextDay: "[Tomorrow] · HH:mm",
    nextWeek: "ddd D MMM · HH:mm",
    lastDay: "[Yesterday] · HH:mm",
    lastWeek: "ddd D MMM · HH:mm",
    sameElse: "ddd D MMM · HH:mm",
  });

export const eventDateRange = (startMs: number, endMs: number) => {
  const start = dayjs(startMs);
  const end = dayjs(endMs);
  if (start.isSame(end, "day")) {
    return `${start.format("ddd D MMM")} · ${start.format("HH:mm")}–${end.format("HH:mm")}`;
  }
  return `${start.format("D MMM HH:mm")} → ${end.format("D MMM HH:mm")}`;
};

export const dayLabel = (ms: number) => {
  const d = dayjs(ms);
  if (d.isSame(dayjs(), "day")) return "Today";
  if (d.isSame(dayjs().add(1, "day"), "day")) return "Tomorrow";
  return d.format("dddd, D MMMM");
};

export const chatTimestamp = (ms: number) => {
  const d = dayjs(ms);
  if (d.isSame(dayjs(), "day")) return d.format("HH:mm");
  if (d.isSame(dayjs().subtract(1, "day"), "day")) return "Yesterday";
  if (d.isAfter(dayjs().subtract(7, "day"))) return d.format("ddd");
  return d.format("D/M/YY");
};

export const countdownParts = (targetMs: number) => {
  const diff = Math.max(0, targetMs - Date.now());
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  return { days, hours, minutes, seconds, done: diff === 0 };
};

export const storyTimeLeft = (expiresAt: number) => {
  const diff = expiresAt - Date.now();
  if (diff <= 0) return "expired";
  const hours = Math.floor(diff / 3_600_000);
  if (hours >= 1) return `${hours}h left`;
  return `${Math.max(1, Math.floor(diff / 60_000))}m left`;
};
