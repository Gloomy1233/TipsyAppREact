import dayjs from "dayjs";
import { byNight, isOn, rangeOf } from "@/utils/when";
import type { TipsyEvent } from "@/types/models";

const at = (text: string) => dayjs(text).valueOf();
/** From and to, as day and hour. */
const range = (when: Parameters<typeof rangeOf>[0], now: string) =>
  rangeOf(when, at(now)).map((ms) => dayjs(ms).format("ddd HH:mm"));
const party = (starts: string, hours = 5) => ({ startsAt: at(starts), endsAt: at(starts) + hours * 3600_000 });

// 2027-01-04 is a Monday.
test("a night ends at six, so one in the morning is still tonight", () => {
  expect(range("tonight", "2027-01-06T20:00")).toEqual(["Wed 20:00", "Thu 06:00"]);
  expect(range("tonight", "2027-01-07T01:00")).toEqual(["Thu 01:00", "Thu 06:00"]);
  expect(range("tomorrow", "2027-01-07T01:00")).toEqual(["Thu 06:00", "Fri 06:00"]);
});

test("the weekend is the next one, or what is left of this one", () => {
  expect(range("weekend", "2027-01-04T12:00")).toEqual(["Fri 16:00", "Mon 06:00"]);
  expect(range("weekend", "2027-01-08T10:00")).toEqual(["Fri 16:00", "Mon 06:00"]);
  expect(range("weekend", "2027-01-08T22:00")).toEqual(["Fri 22:00", "Mon 06:00"]);
  expect(range("weekend", "2027-01-10T12:00")).toEqual(["Sun 12:00", "Mon 06:00"]);
  // Monday at three: Sunday's night isn't over.
  expect(range("weekend", "2027-01-11T03:00")).toEqual(["Mon 03:00", "Mon 06:00"]);
  const [from, to] = rangeOf("weekend", at("2027-01-11T12:00"));
  expect(to - from).toBeLessThan(3 * 86_400_000);
  expect(dayjs(from).format("D MMM")).toBe("15 Jan");
});

test("a party that ends in the morning isn't on tomorrow too, a long one is", () => {
  const now = at("2027-01-08T18:00");
  expect(isOn(party("2027-01-08T23:00", 9), "tonight", now)).toBe(true);
  expect(isOn(party("2027-01-08T23:00", 9), "tomorrow", now)).toBe(false);
  expect(isOn(party("2027-01-08T20:00", 60), "tomorrow", now)).toBe(true);
  expect(isOn(party("2027-01-08T15:00", 5), "weekend", now)).toBe(true);
});

test("parties are grouped by night, live ones first, and empty nights left out", () => {
  const now = at("2027-01-06T20:00");
  const event = (id: string, starts: string) =>
    ({ id, ...party(starts), status: "upcoming", capacity: 10, counts: { approved: 1 } }) as TipsyEvent;
  const groups = byNight(
    [
      event("later", "2027-02-01T20:00"),
      event("live", "2027-01-06T19:00"),
      event("after midnight", "2027-01-07T01:00"),
      event("sunday", "2027-01-10T20:00"),
    ],
    now,
  );
  expect(groups.map((g) => [g.key, ...g.events.map((e) => e.id)])).toEqual([
    ["live", "live"],
    ["tonight", "after midnight"],
    ["week", "sunday"],
    ["later", "later"],
  ]);
});

test("after midnight the coming evening is later today, not tomorrow", () => {
  const evening = { ...party("2027-01-07T21:00"), id: "a", status: "upcoming", capacity: 9, counts: { approved: 1 } } as unknown as TipsyEvent;
  const title = (now: string) => byNight([evening], at(now)).map((g) => g.title);
  expect(title("2027-01-07T01:00")).toEqual(["Later today"]);
  expect(title("2027-01-06T20:00")).toEqual(["Tomorrow"]);
});
