import { countdownParts, dayLabel, eventHours } from "@/utils/datetime";
import { deriveEventState } from "@/utils/eventState";
import { compactNumber, formatPrice, handleFromName, initials } from "@/utils/format";
import { boundingBox, distanceKm, formatDistance } from "@/utils/geo";
import { safeMediaUrl } from "@/utils/mediaUrl";

const HOUR = 3_600_000;
const now = new Date("2027-01-15T20:00:00+02:00").getTime();
const party = (x = {}) => ({
  status: "upcoming" as const,
  startsAt: now + 5 * HOUR,
  endsAt: now + 9 * HOUR,
  capacity: 10,
  counts: { approved: 3, pending: 0, interested: 0, media: 0 },
  ...x,
});

describe("state of a party", () => {
  test.each([
    ["upcoming", {}],
    ["startingSoon", { startsAt: now + 2 * HOUR }],
    ["live", { startsAt: now }],
    ["live", { status: "live" }],
    ["ended", { startsAt: now - 9 * HOUR, endsAt: now }],
    ["ended", { status: "ended" }],
    ["full", { capacity: 3 }],
    ["cancelled", { status: "cancelled", startsAt: now }],
  ])("%s", (state, x) => expect(deriveEventState(party(x), now)).toBe(state));
});

test("distances", () => {
  const syntagma = { latitude: 37.9755, longitude: 23.7348 };
  const thessaloniki = { latitude: 40.6401, longitude: 22.9444 };
  expect(distanceKm(syntagma, thessaloniki)).toBeCloseTo(303, -1);
  expect([0.02, 0.44, 3.14, 42.4].map(formatDistance)).toEqual(["100m", "400m", "3.1km", "42km"]);

  const box = boundingBox(syntagma, 10);
  expect(distanceKm(syntagma, { ...syntagma, latitude: box.maxLat })).toBeCloseTo(10, 0);
  expect(distanceKm(syntagma, { ...syntagma, longitude: box.minLon })).toBeCloseTo(10, 0);
});

test("prices, numbers and names", () => {
  expect([null, 0, 750, 1500].map((p) => formatPrice(p))).toEqual(["Free", "Free", "€7.50", "€15"]);
  expect([999, 1000, 12_480, 2_500_000].map(compactNumber)).toEqual(["999", "1K", "12K", "2.5M"]);
  expect(initials("Maria del Mar")).toBe("MD");
  expect(initials("Άρης Ήλιος")).toBe("ΑΗ");
  expect(handleFromName("Zoë O'Neil")).toBe("zoeoneil");
});

test("dates", () => {
  const start = new Date("2027-01-15T22:00:00+02:00").getTime();
  expect(eventHours(start, start + HOUR)).toBe("22:00–23:00");
  expect(eventHours(start, start + 5 * HOUR)).toBe("22:00–03:00");
  expect(eventHours(start, start + 29 * HOUR)).toBe("22:00 to Sun 17 Jan, 03:00");
  jest.useFakeTimers({ now });
  expect([start, start + 24 * HOUR].map((ms) => dayLabel(ms))).toEqual(["Today", "Tomorrow"]);
  expect(countdownParts(now + 26 * HOUR + 61_000)).toMatchObject({ days: 1, hours: 2, minutes: 1, seconds: 1 });
  expect(countdownParts(now - HOUR).done).toBe(true);
});

test("a path on the phone is never shown as a picture", () => {
  expect(safeMediaUrl("https://x/y.jpg")).toBe("https://x/y.jpg");
  expect(safeMediaUrl("file:///data/y.jpg")).toBeNull();
  expect(safeMediaUrl(null)).toBeNull();
});
