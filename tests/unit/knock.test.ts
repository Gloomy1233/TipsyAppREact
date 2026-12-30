import { addKnock, beatsOf, cleanKnock, gapsOf, playKnock, spacesOf, squeeze } from "@/utils/knock";

const sum = (gaps: number[]) => gaps.reduce((a, b) => a + b, 0);
/** Taps, each this long after the one before. */
const taps = (...gaps: number[]) => [0, ...gaps].reduce<{ at: number; times: number[] }>(
  ({ at, times }, gap) => ({ at: at + gap, times: addKnock(times, at + gap) }),
  { at: 5000, times: [] },
).times;

describe("what is stored of a knock", () => {
  test("the gaps between the taps", () => expect(gapsOf(taps(350, 175, 700))).toEqual([350, 175, 700]));
  test("one knock is an empty list, none is null", () => {
    expect(gapsOf(taps())).toEqual([]);
    expect(gapsOf([])).toBeNull();
  });
  test("the ninth tap does nothing", () => {
    const eight = taps(100, 100, 100, 100, 100, 100, 100);
    expect(eight).toHaveLength(8);
    expect(addKnock(eight, eight.at(-1)! + 100)).toBe(eight);
  });
  test("neither does a tap after four seconds", () => {
    const slow = taps(1100, 1100, 1100);
    expect(addKnock(slow, 5000 + 4000)).toHaveLength(5);
    expect(addKnock(slow, 5000 + 4001)).toBe(slow);
  });
  test("whole numbers, because the rules refuse others", () =>
    expect(gapsOf([10.2, 210.9, 400.4])!.every(Number.isInteger)).toBe(true));
});

describe("what is read of a knock", () => {
  test("broken data becomes a short rhythm", () => expect(cleanKnock(["x", -5, 99999])).toEqual([60, 2000]));
  test("never more than eight knocks or four seconds", () => {
    expect(cleanKnock(Array(500).fill(100))).toHaveLength(7);
    expect(sum(cleanKnock(Array(500).fill(1e9))!)).toBeLessThanOrEqual(4000);
  });
  test("what isn't a list is no knock", () => {
    for (const x of [null, undefined, "tap", 7, {}]) expect(cleanKnock(x)).toBeNull();
    expect(cleanKnock([NaN, Infinity])).toEqual([]);
  });
});

test("a slow knock is told faster, with the same rhythm", () => {
  expect(squeeze([300, 300], 1200)).toEqual([300, 300]);
  expect(squeeze([2000, 1000, 1000], 1200)).toEqual([600, 300, 300]);
  expect(squeeze([], 1200)).toEqual([]);
});

test("dots stand apart, and the longest knock fits", () => {
  const spaces = spacesOf([60, 60, 180, 2000, 120, 120, 1400], 130, 8);
  expect(Math.min(...spaces)).toBeGreaterThan(3);
  expect(sum(spaces) + 8 * 8).toBeLessThanOrEqual(130);
});

describe("playing", () => {
  beforeEach(() => jest.useFakeTimers());
  // The first one comes after a moment to draw.
  const play = (gaps: number[]) => {
    const began = Date.now() + 80;
    const heard: number[] = [];
    const end = jest.fn();
    return { heard, end, stop: playKnock(gaps, () => heard.push(Date.now() - began), end) };
  };

  test("sounds as it was knocked", () => {
    const { heard, end } = play([350, 175, 700]);
    jest.runAllTimers();
    expect(heard).toEqual(beatsOf([350, 175, 700]));
    expect(end).toHaveBeenCalledTimes(1);
  });
  test("stops when it is told to", () => {
    const { heard, end, stop } = play([500, 500]);
    jest.advanceTimersByTime(600);
    stop();
    stop();
    jest.runAllTimers();
    expect(heard).toEqual([0, 500]);
    expect(end).toHaveBeenCalledTimes(1);
  });
  test("one at a time", () => {
    const first = play([500, 500]);
    jest.advanceTimersByTime(100);
    const second = play([200]);
    jest.runAllTimers();
    expect(first.heard).toEqual([0]);
    expect(first.end).toHaveBeenCalledTimes(1);
    expect(second.heard).toEqual([0, 200]);
  });
});
