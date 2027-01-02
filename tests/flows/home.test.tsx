/** The top of Home: what it says by the hour, and the way to swipe through what is on. */
import { act, fireEvent, screen } from "expo-router/testing-library";
import { copy } from "@/copy";
import { currentPath, freshPhone, openApp } from "../app";

beforeEach(freshPhone);

test("it greets by the hour, and the picture opens the parties one by one", async () => {
  await openApp("/home", "alexp");
  const hour = new Date().getHours();
  const { stillUp, morning, afternoon, evening } = copy.home;
  const words = (hour < 6 ? stillUp : hour < 12 ? morning : hour < 18 ? afternoon : evening)("Alex");
  expect(await screen.findByRole("header", { name: words })).toBeOnTheScreen();
  fireEvent.press(await screen.findByRole("button", { name: copy.home.swipePartiesLabel }));
  await act(() => jest.advanceTimersByTimeAsync(600));
  expect(currentPath()).toBe("/clips");
});
