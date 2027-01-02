/** Meeting people: joined, sent to somebody, met, and every way out of it. */
import { act, fireEvent, screen } from "expo-router/testing-library";
import { ScrollView } from "react-native";
import { getApi } from "@/services/api";
import type { Meet, MeetStreet } from "@/utils/meetRoom";
import { freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);

const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const press = async (words: string | RegExp) => {
  fireEvent.press(await screen.findByText(words));
  await pass(600);
};
function now<T>(subscribe: (cb: (value: T) => void, no: (e: Error) => void) => () => void): T {
  let value: T | undefined;
  let refused: Error | undefined;
  subscribe((v) => (value = v), (e) => (refused = e))();
  if (refused) throw refused;
  return value as T;
}
const mine = (id: string) => now<Meet[]>((cb, no) => getApi().subscribeMeets(id, "u_me", cb, no));
const street = (id: string) => now<MeetStreet | null>((cb, no) => getApi().subscribeStreet(id, cb, no));
const PICTURES = ["Sun", "Moon", "Flower", "Guitar", "Cake", "Boat"];
const pair = (id: string) => mine(id).find((m) => m.kind === "pair" && m.state === "open")!;

test("from live mode: three questions, one person, two pictures, and a window goes on", async () => {
  await openApp("/event/e_rooftop_live/live", "alexp");
  await press("Meet somebody new");
  expect(await screen.findByText("Come alone, leave with friends")).toBeOnTheScreen();
  // Nobody is asked who they are by a guess.
  expect(screen.getByRole("button", { name: "Let's go" })).toBeDisabled();
  await press("A man");
  await press("Let's go");
  const before = street("e_rooftop_live")!.lights;
  await press("Who should I talk to?");
  expect(screen.getByText("Go and talk to")).toBeOnTheScreen();

  const meet = pair("e_rooftop_live");
  const them = meet.userIds.find((id) => id !== "u_me")!;
  const right = meet.pictures[them]!;
  // The wrong one costs nothing.
  fireEvent.press(screen.getByLabelText(`Picture: ${PICTURES[(right + 1) % 6]}`));
  await pass(600);
  expect(pair("e_rooftop_live").answers).toEqual({});
  fireEvent.press(screen.getByLabelText(`Picture: ${PICTURES[right]}`));
  await pass(600);
  expect(screen.getByText(/^That's it! Now .* taps yours\.$/)).toBeOnTheScreen();
  await pass(10_000);
  expect(screen.getByText(/^You met .*!$/)).toBeOnTheScreen();
  expect(screen.getByText("A window goes on for the two of you.")).toBeOnTheScreen();
  expect(street("e_rooftop_live")!.lights).toBe(before + 1);
  expect(screen.getByText("People you met")).toBeOnTheScreen();
  // Never the same one again.
  await press("Who's next?");
  expect(pair("e_rooftop_live").userIds).not.toContain(them);
});

test("not now is always fine, and so is stopping", async () => {
  await openApp("/event/e_ending/meet", "alexp");
  expect(screen.getByText("Grace Eze")).toBeOnTheScreen();
  expect(screen.getByText("Grace has tapped yours")).toBeOnTheScreen();
  await press("Not now");
  expect(mine("e_ending")).toEqual([]);
  // Only the two of them: nobody is left to meet.
  await press("Who should I talk to?");
  expect(screen.getByText("You've met everyone who's in")).toBeOnTheScreen();
  await press("Stop playing");
  fireEvent.press(screen.getAllByText("Stop playing").at(-1)!);
  await pass(800);
  expect(screen.getByText("Come alone, leave with friends")).toBeOnTheScreen();
  expect(street("e_ending")!.people.map((p) => p.userId)).toEqual(["u_grace_e"]);
});

test("help is within reach: blocked, and the card is gone for both", async () => {
  await openApp("/event/e_ending/meet", "alexp");
  fireEvent.press(screen.getByLabelText("More"));
  await pass(600);
  expect(screen.getByText("Talk to the host")).toBeOnTheScreen();
  expect(screen.getByText("Report")).toBeOnTheScreen();
  await press("Block");
  await pass(600);
  fireEvent.press(screen.getAllByText("Block").at(-1)!);
  await pass(1500);
  expect(screen.queryByText("Grace Eze")).toBeNull();
  await settle(getApi().signIn("grace.e@tipsy.demo", "any"));
  expect(now<Meet[]>((cb, no) => getApi().subscribeMeets("e_ending", "u_grace_e", cb, no))).toEqual([]);
});

test("asked twice: that's me, and a duel that both must agree on", async () => {
  await openApp("/event/e_host_ending/meet", "alexp");
  await press("That's me");
  expect(screen.getByText("You met Naomi!")).toBeOnTheScreen();
  // Jay asks for a duel. No is an answer too, and Jay isn't told.
  await press("Not now");
  expect(mine("e_host_ending").some((m) => m.userIds.includes("u_jay"))).toBe(false);

  await press("Duel");
  expect(screen.getByText("You and Marcos")).toBeOnTheScreen();
  // Marcos says he won, whatever happened. He has said so before me, and says it again after me.
  const again = "You two don't say the same. Talk it over and tap again.";
  expect(screen.queryByText(again)).toBeNull();
  for (let i = 0; i < 2; i++) {
    await press("Me");
    await pass(2500);
    expect(screen.getByText(again)).toBeOnTheScreen();
  }
  fireEvent.press(screen.getByRole("button", { name: "Marcos" }));
  await pass(3000);
  expect(screen.getByText("Marcos won this one")).toBeOnTheScreen();
  expect(screen.getByText("One minute, two people")).toBeOnTheScreen();
});

test("who I'm sent to comes into view, also when others wait for an answer above", async () => {
  await openApp("/event/e_rooftop_live/meet", "alexp");
  await press("A man");
  await press("Let's go");
  // Somebody asks something first, so the tabs are further down.
  for (let i = 0; i < 30 && !screen.queryByText("That's me"); i++) await pass(1000);
  expect(screen.getByText("That's me")).toBeOnTheScreen();
  fireEvent(screen.getByRole("tab", { name: "Meet" }), "layout", { nativeEvent: { layout: { x: 0, y: 640, width: 372, height: 60 } } });
  const scrollTo = jest.spyOn(ScrollView.prototype as unknown as ScrollView, "scrollTo");
  await press("Who should I talk to?");
  expect(screen.getByText("Go and talk to")).toBeOnTheScreen();
  expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ y: 640 }));
  scrollTo.mockRestore();
});

test("somebody wants a duel while I'm in one: they're told no, and nothing happens to me", async () => {
  await openApp("/event/e_rooftop_live/meet", "alexp");
  await press("A man");
  await press("Let's go");
  const them = street("e_rooftop_live")!.people.find((p) => p.userId !== "u_me")!;
  await settle(getApi().meet("e_rooftop_live", "u_me", { do: "duel", userId: them.userId, card: 0 }));
  // They say yes, then others come by: one with a question, and one for a duel.
  for (let i = 0; i < 100; i++) await pass(1000);
  const duels = mine("e_rooftop_live").filter((m) => m.kind === "duel");
  expect(duels.map((m) => [m.state, m.userIds.includes(them.userId)])).toEqual([["open", true]]);
  expect(screen.getByText("That's me")).toBeOnTheScreen();
});

test("the third square in a row", async () => {
  await openApp("/event/e_host_ending/meet", "alexp");
  await press("Find");
  expect(screen.getByText("2 of 9 found")).toBeOnTheScreen();
  const free = screen.getAllByLabelText(/Still to find$/);
  fireEvent.press(free[0]!);
  await pass(600);
  await press("Eva Mantzou");
  await pass(7000);
  expect(screen.getByText("Found: Eva")).toBeOnTheScreen();
  expect(screen.getByText("Three in a row! 3 of 9 found")).toBeOnTheScreen();
});

test("everybody is talking, then somebody is free", async () => {
  await openApp("/event/e_host_tie/meet", "alexp");
  await press("Who should I talk to?");
  expect(screen.getByText("Everybody is talking right now")).toBeOnTheScreen();
  await pass(13_000);
  expect(screen.getByText("Go and talk to")).toBeOnTheScreen();
});

test("switched off by the host, and not for who isn't there or isn't 18", async () => {
  await openApp("/event/e_simple_in/meet", "alexp");
  expect(screen.getByText(/this is switched off tonight/)).toBeOnTheScreen();
  const join = { do: "join", as: "unsaid", wish: "everyone", clue: null } as const;
  await settle(expect(getApi().meet("e_simple_in", "u_me", join)).rejects.toThrow("switched this off"));
  // On the list, and still at home.
  await settle(getApi().signIn("alekos@tipsy.demo", "any"));
  await settle(expect(getApi().meet("e_host_ending", "u_alekos", join)).rejects.toThrow("Check in first"));
});

test("the morning after: the people I met, without who I blocked", async () => {
  await openApp("/event/e_past_in", "alexp");
  expect(await screen.findByText("People you met")).toBeOnTheScreen();
  expect(mine("e_past_in").flatMap((m) => m.userIds)).not.toContain("u_marios");
});
