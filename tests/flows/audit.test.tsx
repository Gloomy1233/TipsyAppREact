/** One test for each screen that the audit of round 16 found confusing: docs/renewal/AUDIT-16.md. */
import { act, fireEvent, screen } from "expo-router/testing-library";
import { currentPath, freshPhone, openApp } from "../app";

beforeEach(freshPhone);
const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

test("live mode counts heads once, and the same way everywhere", async () => {
  await openApp("/event/e_host_late/live", "alexp");
  await pass(1500);
  const [, here, all] = /^(\d+) here, (\d+) on the list$/.exec(screen.getByText(/^\d+ here, \d+ on the list$/).props.children.toString())!;
  expect(screen.getByText(`${here} of ${all} guests are here`)).toBeOnTheScreen();
});

test("a thank-you is answered with a button that says what it sends", async () => {
  await openApp("/event/e_house_past/notes", "alexp");
  expect((await screen.findAllByText('Answer: "Glad you came"')).length).toBeGreaterThan(0);
  expect(screen.queryByText("Glad you came")).toBeNull();
});

test("already on the list: there is nothing to refuse", async () => {
  await openApp("/invite/INSIDE", "alexp");
  await pass(1500);
  expect(screen.getByText("You're already on this list.")).toBeOnTheScreen();
  expect(screen.queryByText("Not for me")).toBeNull();
  // A line of its own starts with a capital.
  expect(screen.queryByText(/^(today|tomorrow|yesterday) at/)).toBeNull();
});

test("a used code is said once, under the field", async () => {
  await openApp("/invite/USEDUP", "alexp");
  await pass(1500);
  expect(screen.getAllByText(/used/i)).toHaveLength(1);
});

test("the numbers on the dashboard say what they count", async () => {
  await openApp("/dashboard", "alexp");
  expect(await screen.findByText("Past parties")).toBeOnTheScreen();
  expect(screen.getByText("Guests so far")).toBeOnTheScreen();
});

test("a new party nobody knows yet asks for guests, not for a look at an empty list", async () => {
  await openApp("/event/e_host_empty", "alexp");
  await pass(1500);
  expect(screen.queryByText("Guest list")).toBeNull();
  fireEvent.press(screen.getAllByText("Invite people")[0]!);
  await pass(1000);
  expect(currentPath()).toBe("/event/e_host_empty/invites");
});

test("the list of who asks is called that, and says where the last place went", async () => {
  await openApp("/event/e_host_empty/requests", "alexp");
  expect(await screen.findByText("Requests and guests")).toBeOnTheScreen();
  expect(screen.getByText("5 of 6 places free, one is yours")).toBeOnTheScreen();
});

test("beside live mode the button is short enough for one line", async () => {
  await openApp("/event/e_host_simple", "alexp");
  await pass(1500);
  expect(screen.getByText(/^\d+ requests?$/)).toBeOnTheScreen();
});

test("a party that is over offers its photos to who was there, and no button that does nothing", async () => {
  await openApp("/event/e_past_in", "alexp");
  fireEvent.press(await screen.findByText("See the photos"));
  await pass(1000);
  expect(currentPath()).toBe("/event/e_past_in/album");
  screen.unmount();
  await openApp("/event/e_past_unanswered", "alexp");
  expect(await screen.findByText("This one is over")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "This one is over" })).toBeNull();
});

test("what a switch does is there to the last word", async () => {
  await openApp("/event/e_house_next/edit", "alexp");
  fireEvent.press(await screen.findByText("Extras"));
  fireEvent.press(await screen.findByText("Keep it simple"));
  const words = await screen.findByText(/^The app brings two guests/);
  expect(words.props.numberOfLines).toBeUndefined();
});
