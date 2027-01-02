/** Nights, not days: a night ends at six in the morning, so 1 a.m. is still tonight. */
import dayjs from "dayjs";
import type { TipsyEvent } from "@/types/models";
import { deriveEventState } from "./eventState";
import { copy } from "@/copy";

const NIGHT_ENDS = 6;

export type When = "tonight" | "tomorrow" | "weekend";

export const WHEN_LABEL: Record<When, string> = {
  tonight: copy.when.tonight,
  tomorrow: copy.when.tomorrow,
  weekend: copy.when.weekend,
};

/** The morning on which the night of `now` is over. */
const morningAfter = (now: number) => {
  const six = dayjs(now).startOf("day").hour(NIGHT_ENDS);
  return six.valueOf() > now ? six : six.add(1, "day");
};

/** From and until. The weekend is Friday evening to Monday morning, and what is left of it once it has begun. */
export function rangeOf(when: When, now: number = Date.now()): [from: number, to: number] {
  const morning = morningAfter(now);
  if (when === "tonight") return [now, morning.valueOf()];
  if (when === "tomorrow") return [morning.valueOf(), morning.add(1, "day").valueOf()];
  // The day this night began: Sunday's night is still the weekend on Monday at 3.
  const day = morning.subtract(1, "day").day();
  const toFriday = day === 0 || day === 6 ? 0 : 5 - day;
  const toMonday = day === 0 ? 1 : 8 - day;
  const friday = morning.subtract(1, "day").add(toFriday, "day").startOf("day").hour(16);
  return [
    Math.max(now, day === 0 || day === 6 ? now : friday.valueOf()),
    morning.subtract(1, "day").add(toMonday, "day").valueOf(),
  ];
}

/** Whether a party is on at some point in that time. */
export const isOn = (event: Pick<TipsyEvent, "startsAt" | "endsAt">, when: When, now?: number): boolean => {
  const [from, to] = rangeOf(when, now);
  // A night that ends late isn't also tomorrow's. One that still goes on at noon is.
  const late = when === "tomorrow" ? 6 * 3600_000 : 0;
  return event.startsAt < to && event.endsAt > from + late;
};

export interface NightGroup {
  key: "live" | "tonight" | "tomorrow" | "week" | "later";
  title: string;
  events: TipsyEvent[];
}

/** Parties by the night they're on. Empty nights are left out. */
export function byNight(events: TipsyEvent[], now: number = Date.now()): NightGroup[] {
  const morning = morningAfter(now);
  const groups: NightGroup[] = [
    { key: "live", title: copy.common.onNow, events: [] },
    { key: "tonight", title: copy.when.tonight, events: [] },
    // Until six it is still last night, and the coming evening has today's date.
    { key: "tomorrow", title: dayjs(now).hour() < NIGHT_ENDS ? copy.when.laterToday : copy.when.tomorrow, events: [] },
    { key: "week", title: copy.when.inTheNextDays, events: [] },
    { key: "later", title: copy.when.furtherAhead, events: [] },
  ];
  const ends = [morning, morning.add(1, "day"), morning.add(6, "day")].map((d) => d.valueOf());
  for (const event of events) {
    const night = ends.findIndex((end) => event.startsAt < end);
    const at = deriveEventState(event, now) === "live" ? 0 : night < 0 ? 4 : night + 1;
    groups[at]!.events.push(event);
  }
  return groups.filter((g) => g.events.length > 0);
}
