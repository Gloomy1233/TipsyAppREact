import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { currentPath, freshPhone, openApp, settle } from "../app";

/** A wide window: the places at the side with their names, and the night beside the way in. */
jest.mock("@/hooks/useFrame", () => ({
  ...jest.requireActual("@/hooks/useFrame"),
  useNav: () => ({ kind: "side", width: 248 }),
  useWayIn: () => "beside",
}));

beforeEach(freshPhone);

const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const go = async (name: RegExp) => {
  fireEvent.press(screen.getAllByRole("link", { name })[0]!);
  await pass(800);
  return currentPath();
};

// From one tab to the next, which once did nothing at all.
test("every place at the side opens from another", async () => {
  await openApp("/home", "alexp");
  expect(await go(/^Chats/)).toBe("/chats");
  expect(await go(/^Explore/)).toBe("/explore");
  expect(await go(/^Profile/)).toBe("/profile");
  expect(await go(/^Home/)).toBe("/home");
});

test("from a page on top of them, every place opens too", async () => {
  await openApp("/home", "alexp");
  for (const [name, path] of [[/^Chats/, "/chats"], [/^Explore/, "/explore"], [/^Profile/, "/profile"], [/^Home/, "/home"], [/^Tipsy/, "/home"]] as const) {
    expect(await go(/^Notifications/)).toBe("/notifications");
    expect(await go(name)).toBe(path);
  }
  expect(await go(/^Home/)).toBe("/home");
});

test("the night stays beside signing in and making an account", async () => {
  await settle(getApi().signOut());
  await openApp("/welcome");
  expect(screen.getByText("Come on in")).toBeOnTheScreen();
  expect(screen.getByText("Find your night.")).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "I already have an account" }));
  await pass(800);
  expect(currentPath()).toBe("/login");
  expect(screen.getByText("Find your night.")).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  await pass(300);
  expect(screen.getByText("Enter a valid email")).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: "I'm new here" }));
  await pass(800);
  expect(currentPath()).toBe("/register");
  expect(screen.getByText("Who's coming?")).toBeOnTheScreen();
  expect(screen.getByText("Find your night.")).toBeOnTheScreen();
});
