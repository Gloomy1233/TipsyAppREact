/** Where a guest stands, and which of somebody's nights comes first. Both decide what the app tells them to do. */
import { mostUrgent } from "@/components/home/NowCard";
import type { MyNight } from "@/hooks/useMyNights";
import { copy } from "@/copy";
import type { TipsyEvent } from "@/types/models";
import { hasExtra } from "@/utils/extras";
import { RING_OPENS, stageOf, stopsPassed, type Stage } from "@/utils/journey";

const HOUR = 3_600_000;
const now = new Date("2027-01-06T20:00:00Z").getTime();
const party = (x: Partial<TipsyEvent> = {}): TipsyEvent =>
  ({
    id: "e1",
    title: "Rooftop",
    status: "upcoming",
    startsAt: now + 48 * HOUR,
    endsAt: now + 54 * HOUR,
    timezone: "Europe/Athens",
    capacity: 20,
    counts: { approved: 3, pending: 0, interested: 0, media: 0 },
    keyHour: null,
    off: [],
    location: { address: "Veikou 5", exact: null, hiddenUntilApproved: true },
    ...x,
  }) as unknown as TipsyEvent;
const noAddress = { address: null, exact: null, hiddenUntilApproved: true } as unknown as TipsyEvent["location"];
const inside = { checkedInAt: null };
const stage = (x: Partial<Parameters<typeof stageOf>[0]>) => stageOf({ event: party(), request: null, membership: null, ring: null, now, ...x });

test("asking, waiting, and nothing to do after a no", () => {
  expect(stage({})).toBe("ask");
  expect(stage({ request: { status: "pending" } })).toBe("waiting");
  expect(stage({ request: { status: "cancelled" } })).toBe("ask");
  expect(stage({ request: { status: "rejected" } })).toBeNull();
  expect(stage({ request: { status: "blocked" } })).toBeNull();
});

test("the address: later, after a yes, on its way, there", () => {
  const keyHour = { opensBefore: 300, locksAfter: 120 };
  expect(stage({ event: party({ keyHour, location: noAddress }), membership: inside })).toBe("early");
  expect(stage({ event: party({ keyHour, location: noAddress, startsAt: now + 2 * HOUR }), membership: inside })).toBe("confirm");
  expect(stage({ event: party({ location: noAddress }), membership: inside })).toBe("loading");
  expect(stage({ membership: inside })).toBe("ready");
});

test("at the door: from an hour before, told, fetched, in", () => {
  const event = party({ startsAt: now + RING_OPENS });
  expect(stage({ event: party({ startsAt: now + RING_OPENS + 1 }), membership: inside })).toBe("ready");
  expect(stage({ event, membership: inside })).toBe("near");
  expect(stage({ event, membership: inside, ring: { status: "waiting" } })).toBe("told");
  expect(stage({ event, membership: inside, ring: { status: "taken" } })).toBe("fetched");
  expect(stage({ event, membership: inside, ring: { status: "in" } })).toBe("here");
  expect(stage({ event, membership: { checkedInAt: now } })).toBe("here");
});

test("a party that is over or off has no way left", () => {
  expect(stage({ event: party({ status: "cancelled" }), membership: inside })).toBeNull();
  expect(stage({ event: party({ startsAt: now - 9 * HOUR, endsAt: now - HOUR }), membership: inside })).toBeNull();
});

test("the four stops fill up in order", () => {
  const order: Stage[] = ["ask", "waiting", "early", "ready", "here"];
  expect(order.map(stopsPassed)).toEqual([0, 1, 2, 3, 4]);
});

test("everything is on until the host switches it off", () => {
  expect(hasExtra(party(), "bell")).toBe(true);
  expect(hasExtra(party({ off: ["bell"] }), "bell")).toBe(false);
  expect(hasExtra(party({ off: ["bell"] }), "wall")).toBe(true);
});

describe("the one thing that can't wait", () => {
  const night = (as: MyNight["as"], x: Partial<TipsyEvent> = {}): MyNight => ({ as, event: party({ id: `${as}-${JSON.stringify(x).length}`, ...x }) });
  const words = copy.nowCard;
  const on = { startsAt: now - HOUR, endsAt: now + 4 * HOUR, status: "live" } as const;
  const first = (nights: MyNight[], silent: string[] = []) => mostUrgent(nights, new Set(silent), now);

  test("nothing in the next days, nothing to say", () => {
    expect(first([])).toBeNull();
    expect(first([night("guest"), night("host"), night("waiting", on)])).toBeNull();
  });
  test("my own party that is on beats everything, then the one I'm expected at", () => {
    const mine = night("host", on);
    const theirs = night("guest", on);
    expect(first([theirs, mine])).toMatchObject({ title: words.yourPartyIsOn("Rooftop"), to: `/event/${mine.event.id}/live` });
    expect(first([night("host", { counts: { approved: 1, pending: 2, interested: 0, media: 0 } }), theirs])).toMatchObject({ title: words.isOn("Rooftop"), how: words.onTheWay });
  });
  test("without a bell nobody is told to ring", () => {
    expect(first([night("guest", { ...on, off: ["bell"] })])!.how).toBe(words.onTheWayNoBell);
  });
  test("an unanswered question comes before people who ask", () => {
    const silent = night("guest", { startsAt: now + 3 * HOUR });
    const asked = night("host", { counts: { approved: 1, pending: 1, interested: 0, media: 0 } });
    expect(first([asked, silent], [silent.event.id])!.title).toBe(words.stillComing("Rooftop"));
    expect(first([asked, silent])).toMatchObject({ title: words.wantToCome(1, "Rooftop"), to: `/event/${asked.event.id}/requests` });
  });
});
