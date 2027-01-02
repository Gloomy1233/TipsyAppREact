/** Key Hour, as a guest. Feature 02. */
import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { cutDemoOff } from "@/services/connection";
import { AppError } from "@/services/errors";
import { useAnswerStore } from "@/store/answerStore";
import type { TipsyEvent } from "@/types/models";
import { freshPhone, openApp, settle } from "../app";
import { phone } from "../phone";

beforeEach(freshPhone);
afterEach(() => {
  cutDemoOff(false);
  jest.restoreAllMocks();
});

const slow = { timeout: 5000 };
const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
/** The clock on screen sets its next timer when it is drawn, so minutes pass one by one. */
const minutes = async (n: number) => {
  for (let i = 0; i < n; i++) await pass(60_000);
};
const STREET = "Apostolou Pavlou 12, Thissio";

/** What this phone was given about a party. */
const onThePhone = (id: string) => {
  let event: TipsyEvent | null = null;
  getApi().subscribeEvent(id, (e) => (event = e), () => {})();
  return event as TipsyEvent | null;
};
const places = (id: string) => onThePhone(id)!.counts.approved;

test("before the hour the card says when, and the phone has no address", async () => {
  await openApp("/event/e_key_later", "alexp");
  expect(await screen.findByText(/^The address opens .+ at 13:00$/, {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText(/Empedokleous/)).toBeNull();
  expect(screen.queryByText(/^Yes, /)).toBeNull();
  const event = onThePhone("e_key_later")!;
  expect(event.location).toMatchObject({ exact: null, address: null });
  expect(JSON.stringify(event)).not.toContain("Empedokleous");
});

test("the question comes by itself when the hour begins", async () => {
  await openApp("/event/e_key_ten", "alexp");
  expect(await screen.findByText(/^The address opens /, {}, slow)).toBeOnTheScreen();
  await minutes(11);
  expect(await screen.findByText("Still coming?", {}, slow)).toBeOnTheScreen();
  expect(screen.getByText("Yes, with 1 friend")).toBeOnTheScreen();
});

test("a yes turns the key, and the street appears", async () => {
  await openApp("/event/e_key_open", "alexp");
  await screen.findByText("Still coming?", {}, slow);
  expect(screen.getByText("Yes, with 2 friends")).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText("Friends: one less"));
  fireEvent.press(screen.getByText("Yes, with 1 friend"));
  expect(screen.queryByText(STREET)).toBeNull();
  expect(await screen.findByText(STREET, {}, slow)).toBeOnTheScreen();
  expect(screen.getByText("Directions")).toBeOnTheScreen();
  expect(screen.getByText("You're coming with 1 friend")).toBeOnTheScreen();
  expect(screen.queryByText("Still coming?")).toBeNull();
});

test("changing how many friends, afterwards", async () => {
  await openApp("/event/e_key_two", "alexp");
  fireEvent.press(await screen.findByLabelText("Change how many friends you bring", {}, slow));
  fireEvent.press(screen.getByLabelText("Friends: one less"));
  fireEvent.press(screen.getByLabelText("Friends: one less"));
  fireEvent.press(screen.getByText("Save"));
  expect(await screen.findByText("You're coming, just you", {}, slow)).toBeOnTheScreen();
  expect(screen.getByText(/Kallidromiou 9/)).toBeOnTheScreen();
});

test("a no gives the spots back, and asking again works", async () => {
  await openApp("/event/e_key_open", "alexp");
  await screen.findByText("Still coming?", {}, slow);
  const before = places("e_key_open");
  fireEvent.press(screen.getByText("I can't make it"));
  fireEvent.press(await screen.findByText("Give my spot back"));
  expect(await screen.findByText("Thanks for telling Dimitris", {}, slow)).toBeOnTheScreen();
  expect(places("e_key_open")).toBe(before - 3);
  expect(await screen.findByText(/^You told Dimitris you can't make it/, {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("button", { name: /^Ask for a spot/ }));
  fireEvent.press(await screen.findByText("Send request"));
  expect(await screen.findByText(/has your request\. (Now|You)/, {}, slow)).toBeOnTheScreen();
});

test("the way out is there days before, and at a party without a key hour", async () => {
  await openApp("/event/e_key_later", "alexp");
  expect(await screen.findByText("I can't make it", {}, slow)).toBeOnTheScreen();
  screen.unmount();
  await openApp("/event/e_soon_in", "alexp");
  expect(await screen.findByText(/Fokionos Negri 33/, {}, slow)).toBeOnTheScreen();
  expect(screen.getByText("I can't make it")).toBeOnTheScreen();
  expect(screen.queryByText("Still coming?")).toBeNull();
});

test("two hours after the end the key goes back, while the page is open", async () => {
  await openApp("/event/e_key_after", "alexp");
  expect(await screen.findByText(/Iraklidon 12/, {}, slow)).toBeOnTheScreen();
  await minutes(61);
  expect(await screen.findByText("The address is with Artemis again", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText(/Iraklidon 12/)).toBeNull();
  screen.unmount();
  await openApp("/event/e_key_locked", "alexp");
  expect(await screen.findByText("The address is with Danae again", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText(/Iraklidon 14/)).toBeNull();
  expect(onThePhone("e_key_locked")!.location.address).toBeNull();
  screen.unmount();
  // Its host still has it.
  await openApp("/event/e_key_locked", "danae.l");
  expect(await screen.findByText(/Iraklidon 14/, {}, slow)).toBeOnTheScreen();
});

test("a yes without a signal waits, shows nothing, and goes out by itself", async () => {
  await openApp("/event/e_key_open", "alexp");
  await screen.findByText("Still coming?", {}, slow);
  act(() => cutDemoOff(true));
  fireEvent.press(screen.getByText("Yes, with 2 friends"));
  expect(await screen.findByText("We'll open it when you're back online.")).toBeOnTheScreen();
  await pass(10_000);
  expect(screen.queryByText(STREET)).toBeNull();
  fireEvent.press(screen.getByLabelText("Friends: one less"));
  act(() => cutDemoOff(false));
  expect(await screen.findByText(STREET, {}, slow)).toBeOnTheScreen();
  expect(screen.getByText("You're coming with 1 friend")).toBeOnTheScreen();
});

test("a yes that waits survives leaving the page, and the app being closed", async () => {
  await openApp("/event/e_key_open", "alexp");
  await screen.findByText("Still coming?", {}, slow);
  act(() => cutDemoOff(true));
  fireEvent.press(screen.getByText("Yes, with 2 friends"));
  await screen.findByText("We'll open it when you're back online.");
  screen.unmount();
  cutDemoOff(false);
  await openApp("/home");
  expect(await screen.findByText("Your yes arrived", {}, slow)).toBeOnTheScreen();
  expect(onThePhone("e_key_open")!.location.address).toBe(STREET);
  screen.unmount();
  // Sent once.
  await openApp("/home");
  await pass(2000);
  expect(screen.queryByText("Your yes arrived")).toBeNull();
});

test("a yes that waited too long is refused, and says so", async () => {
  await openApp("/home", "alexp");
  act(() => useAnswerStore.getState().keep({ eventId: "e_key_locked", userId: "u_me", friends: 0 }));
  expect(await screen.findByText("Couldn't open it", {}, slow)).toBeOnTheScreen();
  expect(useAnswerStore.getState().waiting).toEqual([]);
});

test("a party that was never loaded says so without a signal, and appears with it", async () => {
  await openApp("/home", "alexp");
  screen.unmount();
  cutDemoOff(true);
  await openApp("/event/e_key_two");
  expect(await screen.findByText("Try again", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText(/Kallidromiou 9/)).toBeNull();
  act(() => cutDemoOff(false));
  expect(await screen.findByText(/Kallidromiou 9/, {}, slow)).toBeOnTheScreen();
});

test("a yes the server refuses leaves the door shut and says why", async () => {
  await openApp("/event/e_key_open", "alexp");
  await screen.findByText("Still coming?", {}, slow);
  jest.spyOn(getApi(), "confirmComing").mockRejectedValue(new AppError("The key hour isn't open right now.", "forbidden"));
  fireEvent.press(screen.getByText("Yes, with 2 friends"));
  expect(await screen.findByText("Couldn't open it", {}, slow)).toBeOnTheScreen();
  expect(screen.getByText("Still coming?")).toBeOnTheScreen();
  expect(screen.queryByText(STREET)).toBeNull();
});

test("a spot the host took back is explained, and can be asked for again", async () => {
  await openApp("/event/e_key_back", "alexp");
  expect(await screen.findByText(/^Despina didn't hear if you're still coming/, {}, slow)).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: /^Ask for a spot/ })).toBeOnTheScreen();
  screen.unmount();
  await openApp("/requests", "alexp");
  expect(await screen.findByText("The host took the spot back", {}, slow)).toBeOnTheScreen();
});

test("someone who isn't in hears that it opens on the day", async () => {
  await openApp("/event/e_key_later", "maria.k");
  expect(await screen.findByText(/for guests who say they're coming\.$/, {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText("I can't make it")).toBeNull();
});

test("Home asks too, and the phone reminds when the key opens", async () => {
  phone.allow();
  await openApp("/home", "alexp");
  const night = await screen.findByLabelText(/Moonlight on the Roof.*Still coming\?/, {}, slow);
  expect(night).toBeOnTheScreen();
  expect(screen.queryByLabelText(/Pancakes at Midnight.*Still coming\?/)).toBeNull();
  await pass(1000);
  const ping = phone.alarms.get("key:e_key_later")!;
  expect(ping.title).toBe("Still coming?");
  expect(ping.body).toMatch(/^\w+, Pangrati\. Say yes/);
  expect(ping.body).not.toContain("Empedokleous");
  // Asked already.
  expect(phone.alarms.has("key:e_key_open")).toBe(false);
});

test("the demo can lose its signal from Settings", async () => {
  await openApp("/settings", "alexp");
  fireEvent.press(await screen.findByLabelText(/^No signal/, {}, slow));
  await expect(settle(getApi().confirmComing("e_key_open", "u_me", 0))).rejects.toMatchObject({ code: "offline" });
  expect(await screen.findByText("No signal. You're seeing what was loaded before.", {}, slow)).toBeOnTheScreen();
});
