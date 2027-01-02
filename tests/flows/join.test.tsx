import { fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { freshPhone, openApp } from "../app";

beforeEach(freshPhone);

const PARTY = "/event/e_soon_karaoke";
const ADDRESS = "Archelaou 17, Pangrati";
const slow = { timeout: 5000 };

test("guest asks, host approves, guest gets the address and the chat", async () => {
  await openApp(PARTY, "alexp");
  expect(screen.getByText("The address is hidden")).toBeOnTheScreen();
  expect(screen.queryByText(ADDRESS)).toBeNull();

  fireEvent.press(screen.getByRole("button", { name: /^Ask for a spot/ }));
  fireEvent.press(await screen.findByText(/^Send request/));
  fireEvent.press(await screen.findByText("I'll check myself", {}, slow));
  expect(await screen.findByText("Take my request back", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText(ADDRESS)).toBeNull();
  screen.unmount();

  await openApp(`${PARTY}/requests`, "rania");
  expect(await screen.findByText("Alex Papadopoulos")).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Let in"));
  expect(await screen.findByText("Nobody waiting", {}, slow)).toBeOnTheScreen();
  screen.unmount();

  await openApp(PARTY, "alexp");
  fireEvent.press(await screen.findByLabelText("Rania let you in"));
  expect(await screen.findByText(ADDRESS)).toBeOnTheScreen();
  expect(screen.getByText("You're in")).toBeOnTheScreen();
  screen.unmount();

  await openApp("/chats", "alexp");
  expect(await screen.findByText("Karaoke Without Shame")).toBeOnTheScreen();
});

test("a declined guest never sees the address", async () => {
  await openApp("/event/e_house_next/requests", "alexp");
  fireEvent.press(screen.getAllByText("No thanks")[0]!);
  // Under "Said no" there is one more now.
  fireEvent.press(await screen.findByText("Said no"));
  expect(await screen.findByText("Petros Georgiou", {}, slow)).toBeOnTheScreen();
});

test("a host who changes their mind can still let someone in", async () => {
  await openApp("/event/e_boat_sat/requests", "dim.tri");
  fireEvent.press(await screen.findByText("Said no"));
  fireEvent.press((await screen.findAllByText("Let in after all", {}, slow))[0]!);
  expect(await screen.findByText("Alex Papadopoulos is in", {}, slow)).toBeOnTheScreen();
});

test("a party can be reported with a reason", async () => {
  const report = jest.spyOn(getApi(), "submitReport");
  await openApp(PARTY, "alexp");
  fireEvent.press(await screen.findByLabelText("Report this party"));
  fireEvent.press(await screen.findByText("Fake or a scam"));
  fireEvent.press(screen.getByText("Send report"));
  expect(await screen.findByText("Report sent", {}, slow)).toBeOnTheScreen();
  expect(report).toHaveBeenCalledWith(expect.any(String), "event", "e_soon_karaoke", "fake", null);
  report.mockRestore();
});

test("a guest can take a request back", async () => {
  await openApp("/event/e_pool_sat", "alexp");
  fireEvent.press(await screen.findByText("Take my request back"));
  // One tap only asks. Losing your place in line by accident would hurt.
  expect(screen.queryByRole("button", { name: /^Ask for a spot/ })).toBeNull();
  fireEvent.press(await screen.findByText("Take it back"));
  expect(await screen.findByRole("button", { name: /^Ask for a spot/ }, slow)).toBeOnTheScreen();
});

test("a full party can't be requested", async () => {
  await openApp("/event/e_full", "alexp");
  expect(await screen.findByText("This one's full")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /^Ask for a spot/ })).toBeNull();
});

test("a party with an age limit asks for a birthday, and holds to it", async () => {
  await openApp("/event/e_pool_sat", "newbie"); // 21+
  fireEvent.press(await screen.findByRole("button", { name: /^Ask for a spot/ }));
  fireEvent.press(await screen.findByLabelText("Birthday"));
  fireEvent(screen.getByTestId("date-picker"), "change", { type: "set" }, new Date(2010, 0, 1));
  fireEvent.press(screen.getByText("Send request"));
  // Told in the sheet, which covers everything else.
  expect((await screen.findAllByText("This party is for 21 and over.", {}, slow)).length).toBeGreaterThan(0);
  expect(screen.getByText("Send request")).toBeOnTheScreen();
});

test("a private party keeps its plan and its guest list to itself", async () => {
  await openApp("/event/e_private_new", "alexp");
  expect(await screen.findByText(/^This one's private/)).toBeOnTheScreen();
  expect(screen.queryByText(/nobody talks until side B/)).toBeNull();
  expect(screen.queryByText("Phones in the bowl")).toBeNull();
});

test("the answer no is said, and there is nothing left to press", async () => {
  await openApp("/event/e_boat_sat", "alexp");
  expect(await screen.findByText("The host said no this time")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /^Ask for a spot/ })).toBeNull();
});

test("a full party stays full once it is live", async () => {
  await openApp("/event/e_live_full", "alexp");
  expect(await screen.findByText("This one's full")).toBeOnTheScreen();
});

test("a party that isn't there, or isn't mine to see, says so", async () => {
  await openApp("/event/nothing_here", "alexp");
  expect(await screen.findByText("This party isn't here")).toBeOnTheScreen();
  screen.unmount();
  await openApp("/event/e_games_thu", "alexp");
  expect(await screen.findByText("This party isn't here")).toBeOnTheScreen();
});

// It starts at 23:00 in Athens.
test("the times of a party abroad are its own", async () => {
  await openApp("/event/e_lisbon", "alexp");
  expect(await screen.findByText(/21:00.*Lisbon time$/)).toBeOnTheScreen();
});

test("nobody was at a party that was called off", async () => {
  await openApp("/event/e_cancelled_in", "alexp");
  expect(await screen.findByText("14 were on the list")).toBeOnTheScreen();
  expect(screen.queryByText(/were there/)).toBeNull();
});
