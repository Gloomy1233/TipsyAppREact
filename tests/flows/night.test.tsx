import { fireEvent, screen } from "expo-router/testing-library";
import { freshPhone, openApp } from "../app";

beforeEach(freshPhone);

const slow = { timeout: 5000 };

test("on the night a guest reads announcements and votes once", async () => {
  await openApp("/event/e_rooftop_live/live", "alexp");
  expect(screen.getByText(/^Elevator code 2580/)).toBeOnTheScreen();

  expect(screen.getByText("34 votes · tap to vote")).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Greek hour 🇬🇷"));
  expect(await screen.findByText("35 votes")).toBeOnTheScreen();
  // Changing your mind moves the vote, it doesn't add one.
  fireEvent.press(screen.getByText("Switch to house 🏠"));
  expect(await screen.findByText("35 votes")).toBeOnTheScreen();
});

test("the host posts an announcement and guests are told", async () => {
  await openApp("/event/e_rooftop_live/live", "maria.k");
  fireEvent.press(screen.getByText("Announce"));
  fireEvent.changeText(
    await screen.findByPlaceholderText(/^The rooftop bar/),
    "Pizza is here, second floor",
  );
  fireEvent.press(screen.getByText("Send announcement"));
  expect(await screen.findByText("Pizza is here, second floor", {}, slow)).toBeOnTheScreen();
  screen.unmount();

  await openApp("/notifications", "alexp");
  expect(await screen.findByText("Pizza is here, second floor")).toBeOnTheScreen();
});

test("checking in shows you as here", async () => {
  await openApp("/event/e_host_live/live", "alexp");
  fireEvent.press(screen.getByText("Check in"));
  expect(await screen.findByText("Checked in 🥂", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText("Check in")).toBeNull();
});
