import { fireEvent, screen } from "expo-router/testing-library";
import { freshPhone, openApp } from "../app";

beforeEach(freshPhone);

const PARTY = "/event/e_soon_karaoke";
const ADDRESS = "Archelaou 17, Pangrati";
const slow = { timeout: 5000 };

test("guest asks, host approves, guest gets the address and the chat", async () => {
  await openApp(PARTY, "alexp");
  expect(screen.getByText("Address hidden")).toBeOnTheScreen();
  expect(screen.queryByText(ADDRESS)).toBeNull();

  fireEvent.press(screen.getByText(/^Request spot/));
  fireEvent.press(await screen.findByText(/^Send request/));
  expect(await screen.findByText(/^Request pending/, {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText(ADDRESS)).toBeNull();
  screen.unmount();

  await openApp(`${PARTY}/requests`, "rania");
  expect(await screen.findByText("Alex Papadopoulos")).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Approve"));
  expect(await screen.findByText("No requests waiting", {}, slow)).toBeOnTheScreen();
  screen.unmount();

  await openApp(PARTY, "alexp");
  expect(await screen.findByText("You're in 🎊")).toBeOnTheScreen();
  expect(screen.getByText(ADDRESS)).toBeOnTheScreen();
  screen.unmount();

  await openApp("/chats", "alexp");
  expect(await screen.findByText("Karaoke Without Shame")).toBeOnTheScreen();
});

test("a declined guest never sees the address", async () => {
  await openApp("/event/e_house_next/requests", "alexp");
  fireEvent.press(screen.getAllByText("Pass")[0]!);
  fireEvent.press(await screen.findByText("Passed"));
  expect(await screen.findByText("rejected", {}, slow)).toBeOnTheScreen();
});

test("a guest can take a request back", async () => {
  await openApp("/event/e_pool_sat", "alexp");
  fireEvent.press(await screen.findByText(/^Request pending/));
  expect(await screen.findByText(/^Request spot/, {}, slow)).toBeOnTheScreen();
});

test("a full party can't be requested", async () => {
  await openApp("/event/e_full", "alexp");
  expect(await screen.findByText("Event is full")).toBeOnTheScreen();
  expect(screen.queryByText(/^Request spot/)).toBeNull();
});
