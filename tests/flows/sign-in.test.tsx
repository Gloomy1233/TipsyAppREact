import { fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { currentPath, freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);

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
