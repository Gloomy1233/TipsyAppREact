import { demoApi, demoTricks, resetDemoDb } from "@/services/api/demoApi";
import { DEMO_USER_ID } from "@/services/api/seed";
import { ENDING_PARTY, KNOCK_PARTY } from "@/services/api/demoTricks";
import type { Ring, Ending } from "@/types/models";

beforeEach(async () => {
  jest.useFakeTimers();
  resetDemoDb();
  const signedIn = demoApi.signInAsDemo();
  await jest.advanceTimersByTimeAsync(1000);
  await signedIn;
});
afterEach(() => jest.useRealTimers());

test("three presses, three people downstairs", () => {
  let rings: Ring[] = [];
  const off = demoApi.subscribeRings(KNOCK_PARTY, (r) => (rings = r));
  const before = rings.length;
  const names = [demoTricks.knock(), demoTricks.knock(), demoTricks.knock()];
  expect(names.every(Boolean)).toBe(true);
  expect(new Set(names).size).toBe(3);
  expect(rings).toHaveLength(before + 3);
  off();
});

test("Maria's last songs play by themselves, and my vote decides", async () => {
  let ending: Ending | null = null;
  const off = demoApi.subscribeEnding(ENDING_PARTY, (e) => (ending = e));
  expect(ending).toBeNull();
  expect(demoTricks.ending()).toBe(true);
  expect(demoTricks.ending()).toBe(false);
  const vote = demoApi.voteLastSong(ENDING_PARTY, DEMO_USER_ID, "s2");
  await jest.advanceTimersByTimeAsync(1000);
  await vote;
  await jest.advanceTimersByTimeAsync(120_000);
  expect(ending).toMatchObject({ songsLeft: 0, winnerId: "s2" });
  off();
});

test("a code from somebody who blocked me doesn't open their party", async () => {
  const looked = demoApi.lookUpInvite("BANNED").then(() => "opened", () => "refused");
  await jest.advanceTimersByTimeAsync(1000);
  expect(await looked).toBe("refused");
});
