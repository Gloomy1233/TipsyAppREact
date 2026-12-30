import { fireEvent, screen } from "expo-router/testing-library";
import { currentPath, freshPhone, openApp } from "../app";

beforeEach(freshPhone);

test("a host publishes a party in four steps, and strangers don't see the address", async () => {
  await openApp("/event/new", "alexp");
  const next = () => fireEvent.press(screen.getByText("Continue"));

  // Nothing filled in yet: the wizard stays where it is.
  next();
  expect(screen.getByText("Step 1 of 4 · Basics")).toBeOnTheScreen();

  fireEvent.changeText(screen.getByPlaceholderText(/^Neon Nights/), "Tuesday Vinyl Club");
  fireEvent.changeText(
    screen.getByPlaceholderText(/^What should guests expect/),
    "Bring one record you love and one you regret.",
  );
  next();
  fireEvent.press(await screen.findByText("Disco"));
  next();
  fireEvent.changeText(await screen.findByPlaceholderText(/^Dimitrakopoulou/), "Veikou 5, Koukaki");
  fireEvent.changeText(screen.getByPlaceholderText("Koukaki"), "Koukaki");
  next();
  fireEvent.press(await screen.findByText(/^Publish event/));

  expect(await screen.findByText("Manage requests", {}, { timeout: 5000 })).toBeOnTheScreen();
  expect(screen.getByText("Tuesday Vinyl Club")).toBeOnTheScreen();
  expect(screen.getByText("Veikou 5, Koukaki")).toBeOnTheScreen();
  const party = currentPath();
  screen.unmount();

  await openApp(party, "newbie");
  expect(await screen.findByText("Tuesday Vinyl Club")).toBeOnTheScreen();
  expect(screen.getByText("Request to join")).toBeOnTheScreen();
  expect(screen.queryByText("Veikou 5, Koukaki")).toBeNull();
});
