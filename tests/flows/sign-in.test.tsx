import { fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { storage, StorageKeys } from "@/services/storage";
import { currentPath, freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);

test("a phone that never ran the app asks for a look first, and keeps it", async () => {
  storage.delete(StorageKeys.look);
  await settle(getApi().signOut());
  await openApp("/");
  await screen.findByText("Pick your light");
  expect(currentPath()).toBe("/look");

  fireEvent.press(screen.getByRole("radio", { name: /^Neon/ }));
  // Only shown so far: closing the app now asks again.
  expect(storage.getString(StorageKeys.look)).toBeUndefined();
  fireEvent.press(screen.getByText("Go with Neon"));
  expect(await screen.findByText("Behind one of these doors is your night")).toBeOnTheScreen();
  expect(storage.getString(StorageKeys.look)).toBe("neon");

  screen.unmount();
  await openApp("/");
  await screen.findByText("Behind one of these doors is your night");
});

test("a new visitor starts at Welcome and can walk into the demo city", async () => {
  await settle(getApi().signOut());
  await openApp("/");
  expect(await screen.findByText("Behind one of these doors is your night")).toBeOnTheScreen();

  fireEvent.press(screen.getByText("Explore the demo city"));
  await screen.findByText("Continue", {}, { timeout: 5000 });
  expect(currentPath()).toBe("/onboarding");
});

test("someone with an account signs in and lands on Home", async () => {
  await openApp("/home", "maria.k");
  screen.unmount();
  await settle(getApi().signOut());
  await openApp("/login");

  fireEvent.changeText(screen.getByPlaceholderText("you@night.life"), "maria.k@tipsy.demo");
  fireEvent.changeText(screen.getByPlaceholderText("••••••••"), "secret-1");
  fireEvent.press(screen.getByText("Sign in"));

  await screen.findByText("Happening soon", {}, { timeout: 5000 });
  expect(currentPath()).toBe("/home");
});

test("a wrong email is explained before anything is sent", async () => {
  await settle(getApi().signOut());
  await openApp("/login");
  fireEvent.changeText(screen.getByPlaceholderText("you@night.life"), "not-an-email");
  fireEvent.press(screen.getByText("Sign in"));
  expect(await screen.findByText(/valid email/i)).toBeOnTheScreen();
  expect(currentPath()).toBe("/login");
});
