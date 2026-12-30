import { sceneOf } from "@/components/maps/OsmMap";
import { MAP_PAGE } from "@/components/maps/mapPage";
import { palettes } from "@/theme/palette";
import { buildDemoCity } from "@/services/api/seed";
import { secureRandom } from "@/services/random";
import { ageOn, birthDateOf } from "@/utils/age";
import { dayLabel, eventHours, zoneNote } from "@/utils/datetime";
import { firstUnfinished, newDraft, parsePrice, stepProblem, toEventInput } from "@/utils/eventDraft";
import { filterEvents } from "@/utils/eventFilters";
import { placesLeft } from "@/utils/eventState";
import { approximateLocation, circleStillFits, distanceKm, roundPoint } from "@/utils/geo";

const HOUR = 3600_000;
const now = new Date("2027-01-15T12:00:00+02:00").getTime();
const home = { latitude: 37.96234, longitude: 23.72891 };

test("age changes on the birthday, not before", () => {
  const born = birthDateOf(new Date(2009, 0, 16));
  expect(ageOn(born, now)).toBe(17);
  expect(ageOn(born, now + 24 * HOUR)).toBe(18);
});

test("a price is money above zero, with a comma or a dot", () => {
  expect(["10", "10,50", "10.5", " 7 "].map(parsePrice)).toEqual([1000, 1050, 1050, 700]);
  expect(["", "0", "0,00", "abc", "-5", "1.234", "10,5,5"].map(parsePrice)).toEqual(
    Array(7).fill(null),
  );
});

describe("a party that is being written", () => {
  const good = {
    ...newDraft(now),
    title: "Vinyl Club",
    description: "Bring one record you love.",
    music: ["disco" as const],
    address: "Veikou 5",
    city: "Athens",
    areaLabel: "Koukaki",
    pin: home,
    pinChecked: true,
  };

  test("is ready when nothing is missing", () => {
    expect(firstUnfinished(good, now)).toBe(-1);
    expect(toEventInput(good)).toMatchObject({ exactLocation: home, areaLabel: "Koukaki" });
  });

  test("can't start in the past, also when the draft is old", () => {
    expect(stepProblem(good, "When and where", now)).toBeNull();
    expect(firstUnfinished(good, good.startsAt + 1)).toBe(1);
  });

  test("needs a pin that belongs to the address", () => {
    expect(stepProblem({ ...good, pin: null }, "When and where", now)).toMatch(/pin on the map/);
    expect(stepProblem({ ...good, pinChecked: false }, "When and where", now)).toMatch(/Check that the pin/);
  });

  test("needs a price when entry is paid", () => {
    expect(stepProblem({ ...good, entryType: "paid", price: "0" }, "Guests", now)).toMatch(/price/);
    expect(toEventInput({ ...good, entryType: "paid", price: "10,50" }).entry.price).toBe(1050);
  });
});

test("the public circle hides the address: anywhere inside, never on it", () => {
  const points = Array.from({ length: 200 }, () => approximateLocation(home, "Koukaki", secureRandom));
  const metres = points.map((p) => distanceKm(home, p) * 1000);
  expect(Math.max(...metres)).toBeLessThanOrEqual(600);
  expect(points.every((p) => circleStillFits(home, p))).toBe(true);
  // Spread out: not a fixed distance that could be subtracted.
  expect(Math.max(...metres) - Math.min(...metres)).toBeGreaterThan(300);
  expect(new Set(points.map((p) => `${p.latitude},${p.longitude}`)).size).toBe(200);
});

test("only the neighbourhood of a position is kept", () => {
  expect(roundPoint(home)).toEqual({ latitude: 37.96, longitude: 23.73 });
});

test("places left count the host and every friend", () => {
  const counts = { approved: 9, pending: 0, interested: 0, media: 0 };
  expect(placesLeft({ capacity: 10, counts })).toBe(1);
  expect(placesLeft({ capacity: 8, counts })).toBe(0);
});

test("filters: several at once, and search without accents or capitals", () => {
  const { events } = buildDemoCity(now);
  const ids = (f: Parameters<typeof filterEvents>[1]) => filterEvents(events, f).map((e) => e.id);
  expect(ids({})).toHaveLength(events.length);
  expect(ids({ query: "KARAOKE shame" })).toContain("e_soon_karaoke");
  expect(ids({ query: "no such party" })).toEqual([]);
  const both = filterEvents(events, { music: ["disco"], freeOnly: true });
  expect(both.length).toBeGreaterThan(0);
  expect(both.every((e) => e.entry.type === "free" && e.music.includes("disco"))).toBe(true);
});

test("times are the party's own, and say so when the phone is elsewhere", () => {
  const party = (start: number, zone: string) =>
    `${dayLabel(start, zone)} ${eventHours(start, start + HOUR, zone)}`;
  const start = new Date("2027-01-16T23:00:00Z").getTime(); // 01:00 in Athens
  expect(party(start, "Europe/Lisbon")).toBe("Saturday, 16 January 23:00–00:00");
  expect(party(start, "Europe/Athens")).toBe("Sunday, 17 January 01:00–02:00");
  const summer = new Date("2027-07-16T22:30:00Z").getTime();
  expect(party(summer, "America/New_York")).toBe("Friday, 16 July 18:30–19:30");
  expect(zoneNote(start, "Europe/Lisbon")).toBe("Lisbon time");
  expect(zoneNote(start, "Europe/Athens")).toBeNull();
  expect(zoneNote(start, "Not/AZone")).toBeNull();
});

test("nothing in a party can become code on the map", () => {
  const scene = sceneOf(
    {
      center: { latitude: "(alert(1),1)" as never, longitude: 23 },
      markers: [
        {
          id: "a",
          latitude: 37,
          longitude: 23,
          name: "</script><script>alert(1)</script>",
          category: "house",
        },
        { id: "b", latitude: 999, longitude: 23, name: "Nowhere", category: "pool" },
      ],
    },
    palettes.pastel.light,
  );
  expect(scene.center).toEqual([0, 0]);
  expect(scene.markers).toHaveLength(1);
  // The page is always the same, and builds what it draws from nodes, never from HTML:
  // a party's name can only become a label.
  expect(MAP_PAGE).not.toContain("innerHTML");
  expect(MAP_PAGE).not.toContain("alert(1)");
  expect(MAP_PAGE.match(/integrity="sha384-/g)).toHaveLength(2);
});
