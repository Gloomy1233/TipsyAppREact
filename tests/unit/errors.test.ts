import { firstAnswer } from "@/services/firebase/firstAnswer";
import { AppError, messageOf } from "@/services/errors";
import { guarded } from "@/services/api/guard";
import type { TipsyApi } from "@/services/api";
import { toAppError } from "@/services/firebase/errors";
import * as connection from "@/services/connection";

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const api = (methods: Partial<TipsyApi>) => guarded(methods as TipsyApi);

test("without a signal nothing is sent, and reading still tries", async () => {
  jest.spyOn(connection, "isOnline").mockReturnValue(false);
  const requestToJoin = jest.fn(async () => {});
  const getEvent = jest.fn(async () => null);
  const { requestToJoin: ask, getEvent: read } = api({ requestToJoin, getEvent });
  await expect(ask("e", "u", null, 0)).rejects.toMatchObject({ code: "offline" });
  expect(requestToJoin).not.toHaveBeenCalled();
  await expect(read("e")).resolves.toBeNull();
});

test("a write that hangs is called slow, not failed", async () => {
  jest.useFakeTimers();
  const { votePoll } = api({ votePoll: () => new Promise(() => {}) });
  const vote = votePoll("e", "p", "u", "o").catch((e: AppError) => e.code);
  await jest.advanceTimersByTimeAsync(20_000);
  await expect(vote).resolves.toBe("slow");
});

test("Firebase's codes become sentences, and never reach the user as codes", () => {
  const said = (code: string, details?: object) => messageOf(toAppError({ code, details }));
  expect(said("auth/invalid-credential")).toMatch(/don't match/);
  expect(said("permission-denied")).toMatch(/don't have access/);
  expect(said("functions/failed-precondition", { reason: "full", left: 2 })).toMatch(/Only 2 places left/);
  expect(said("functions/failed-precondition", { reason: "already-answered" })).toMatch(/already answered/);
  expect(said("something/new")).toBe("That didn't work. Give it another try.");
  expect(messageOf(new TypeError("x is undefined"))).not.toContain("undefined");
});

test("a listener's first \"nothing\" is only believed from the server", () => {
  const phone = { metadata: { fromCache: true } };
  const server = { metadata: { fromCache: false } };
  const empty = firstAnswer();
  expect(empty(phone, true)).toBe(false);
  expect(empty(server, true)).toBe(true);
  // Once something was there, taking it away on the phone counts at once.
  const list = firstAnswer();
  expect(list(phone, false)).toBe(true);
  expect(list(phone, true)).toBe(true);
});
