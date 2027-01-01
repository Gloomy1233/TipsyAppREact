/** Full bars and still no answer: the app has to notice by itself. */
import { isOnline, listenToServer, onConnectionChange } from "@/services/connection";

beforeEach(() => jest.useFakeTimers());

test("a server that stays quiet counts as no signal, and one answer as a signal again", () => {
  const told: boolean[] = [];
  const off = onConnectionChange((online) => told.push(online));
  const server = listenToServer();
  server.heard(true);
  // Changing from wifi to 4G.
  server.heard(false);
  jest.advanceTimersByTime(4000);
  server.heard(true);
  jest.advanceTimersByTime(10_000);
  expect(isOnline()).toBe(true);

  server.heard(false);
  jest.advanceTimersByTime(4000);
  // Said again, which doesn't start the wait anew.
  server.heard(false);
  jest.advanceTimersByTime(1500);
  expect(isOnline()).toBe(false);
  server.heard(true);
  expect(isOnline()).toBe(true);
  expect(told).toEqual([false, true]);
  off();
  server.stop();
});

test("signing out without a signal doesn't leave the sign-in screen cut off", () => {
  const first = listenToServer();
  const second = listenToServer();
  first.heard(false);
  jest.advanceTimersByTime(6000);
  second.stop();
  expect(isOnline()).toBe(false);
  first.stop();
  expect(isOnline()).toBe(true);
});
