import { act, fireEvent, screen } from "expo-router/testing-library";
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

  // No account and no questions: straight to the parties.
  fireEvent.press(screen.getByText("Look around first"));
  await screen.findByLabelText("Host a party", {}, { timeout: 5000 });
  expect(currentPath()).toBe("/home");
});

test("signing up takes two steps, and a taken handle is said before the second", async () => {
  await settle(getApi().signOut());
  await openApp("/register");
  fireEvent.press(await screen.findByText("Continue"));
  expect(await screen.findByText("Tell us your name")).toBeOnTheScreen();

  fireEvent.changeText(screen.getByLabelText("Name"), "Maria K");
  fireEvent.changeText(screen.getByLabelText("Handle"), "maria.k");
  expect(await screen.findByText(/^Someone has that one/, {}, { timeout: 5000 })).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText("Birthday"));
  fireEvent(screen.getByTestId("date-picker"), "change", { type: "set" }, new Date(2000, 5, 1));
  fireEvent.press(screen.getByText("Continue"));
  await act(() => jest.advanceTimersByTimeAsync(500));
  expect(screen.queryByLabelText("Email")).toBeNull();

  fireEvent.changeText(screen.getByLabelText("Handle"), "maria.kk");
  expect(await screen.findByText("It's yours if you want it", {}, { timeout: 5000 })).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Continue"));
  fireEvent.changeText(await screen.findByLabelText("Email"), "maria@example.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "long-enough");
  fireEvent.press(screen.getByText("Create account"));
  await screen.findByLabelText("Host a party", {}, { timeout: 5000 });
  expect(currentPath()).toBe("/home");
});

test("a sign-up that was cut off is finished before anything else", async () => {
  await openApp("/home", "halfway");
  expect(await screen.findByText("Almost in")).toBeOnTheScreen();
  expect(currentPath()).toBe("/finish-profile");

  fireEvent.changeText(screen.getByLabelText("Name"), "Hallie Way");
  fireEvent.changeText(screen.getByLabelText("Handle"), "hallie");
  expect(await screen.findByText("It's yours if you want it", {}, { timeout: 5000 })).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText("Birthday"));
  fireEvent(screen.getByTestId("date-picker"), "change", { type: "set" }, new Date(2000, 5, 1));
  fireEvent.press(screen.getByText("Save and continue"));
  await screen.findByLabelText("Host a party", {}, { timeout: 5000 });
  expect(currentPath()).toBe("/home");
});

test("a forgotten password gets a link, without saying who has an account", async () => {
  await settle(getApi().signOut());
  await openApp("/login");
  fireEvent.changeText(screen.getByPlaceholderText("you@night.life"), "someone@example.com");
  fireEvent.press(screen.getByText("Forgot password?"));
  expect(await screen.findByLabelText("Your email")).toHaveProp("value", "someone@example.com");
  fireEvent.press(screen.getByText("Send the link"));
  expect(await screen.findByText("Check your inbox", {}, { timeout: 5000 })).toBeOnTheScreen();
  expect(screen.getByText(/^If someone@example.com has an account/)).toBeOnTheScreen();
});

test("someone with an account signs in and lands on Home", async () => {
  await openApp("/home", "maria.k");
  screen.unmount();
  await settle(getApi().signOut());
  await openApp("/login");

  fireEvent.changeText(screen.getByPlaceholderText("you@night.life"), "maria.k@tipsy.demo");
  fireEvent.changeText(screen.getByPlaceholderText("••••••••"), "secret-1");
  fireEvent.press(screen.getByText("Sign in"));

  await screen.findByText("Your nights", {}, { timeout: 5000 });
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
