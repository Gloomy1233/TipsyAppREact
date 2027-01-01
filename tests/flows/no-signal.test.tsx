/**
 * What the live backend does without a signal: nothing. Its listeners wait in
 * silence, so every page has to say so by itself and leave a way out.
 */
import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { cutDemoOff } from "@/services/connection";
import type { TipsyApi } from "@/services/api/types";
import { currentPath, freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);
afterEach(() => {
  cutDemoOff(false);
  jest.restoreAllMocks();
});

const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
/** Listeners that never answer. */
const silent = (...names: (keyof TipsyApi)[]) =>
  names.forEach((name) => jest.spyOn(getApi(), name as "subscribeEvent").mockImplementation(() => () => {}));
const ALL = ["subscribeEvent", "subscribeMyMembership", "subscribeMyRequests", "subscribeEnding"] as const;

test.each([
  ["a party", "/event/e_open_air"],
  ["live mode", "/event/e_rooftop_live/live"],
  ["a profile", "/user/u_maria"],
  ["the sign", "/event/e_host_ending/sign"],
  ["the games", "/event/e_rooftop_live/games"],
])("%s that doesn't load has a way back, and says why", async (_, route) => {
  await settle(getApi().signIn("alexp@tipsy.demo", "any"));
  await openApp("/home", "alexp");
  screen.unmount();
  const own = getApi().subscribeProfile;
  silent(...ALL);
  // My own profile is what the app opens with.
  jest.spyOn(getApi(), "subscribeProfile").mockImplementation((id, cb, no) => (id === "u_me" ? own(id, cb, no) : () => {}));
  await openApp(route, "alexp");
  expect(screen.getAllByRole("button", { name: "Back" }).length).toBeGreaterThan(0);
  expect(screen.queryByText("No signal")).toBeNull();

  act(() => cutDemoOff(true));
  await pass(3000);
  expect(screen.getByText("No signal")).toBeOnTheScreen();
  expect(screen.getByText("Try again")).toBeOnTheScreen();
  fireEvent.press(screen.getAllByRole("button", { name: "Back" })[0]!);
  await pass(1000);
  expect(currentPath()).toBe("/home");
});

test("a party the phone knows, without knowing whether I'm in: no empty bar, and no second request", async () => {
  silent("subscribeMyMembership", "subscribeMyRequests");
  await openApp("/event/e_rooftop_live", "alexp");
  expect(screen.queryByText("Try again")).toBeNull();
  act(() => cutDemoOff(true));
  await pass(3000);
  expect(screen.getByText("We can't see whether you're on the list right now")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  expect(screen.queryByText("Ask for a spot")).toBeNull();

  jest.restoreAllMocks();
  fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  act(() => cutDemoOff(false));
  await pass(1000);
  expect(screen.getByRole("button", { name: "Open live mode" })).toBeOnTheScreen();
});
