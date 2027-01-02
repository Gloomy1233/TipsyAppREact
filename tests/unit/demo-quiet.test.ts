/** What the others do by themselves tells the screens, and doesn't write the whole demo city to the phone. */
import { getApi } from "@/services/api";
import { storage, StorageKeys } from "@/services/storage";
import { freshPhone, settle } from "../app";

beforeEach(freshPhone);
afterEach(() => jest.restoreAllMocks());

/** How often the city was written, from now on. */
const saves = () => {
  const save = jest.spyOn(storage, "setObject");
  return () => save.mock.calls.filter(([key]) => key === StorageKeys.mockDb).length;
};
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);

test("a table that plays by itself moves on and saves nothing; what I do there is saved", async () => {
  const api = getApi();
  await settle(api.signInAsDemo());
  await pass(1000);
  const written = saves();
  const moves: unknown[] = [];
  const stop = api.subscribeGame("e_rooftop_live", (game) => moves.push(game), () => {});
  await pass(20_000);
  expect(moves.length).toBeGreaterThan(3);
  expect(written()).toBe(0);

  await settle(api.sitDown("e_rooftop_live", "u_me"));
  await pass(1000);
  expect(written()).toBe(1);
  stop();
});

test("nor do votes for the last song", async () => {
  const api = getApi();
  await settle(api.signInAsDemo());
  await pass(1000);
  await settle(api.startEnding("e_host_late", ["Blue Monday", "Zorbas"], null));
  await pass(1000);
  const written = saves();
  const votes: number[] = [];
  const stop = api.subscribeSongVotes("e_host_late", (all) => votes.push(all.length), () => {});
  await pass(6000);
  expect(votes.at(-1)).toBeGreaterThan(votes[0]!);
  expect(written()).toBe(0);
  stop();
});
