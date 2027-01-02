/** What the app tells people to do: on the way to a party, at its door, and around it. */
import { act, fireEvent, screen } from "expo-router/testing-library";
import { ClipPager } from "@/components/clips/ClipPager";
import { copy } from "@/copy";
import { getApi } from "@/services/api";
import { storage, StorageKeys } from "@/services/storage";
import type { EventMember, TipsyEvent } from "@/types/models";
import { currentPath, freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);
afterEach(() => jest.restoreAllMocks());
const slow = { timeout: 5000 };
const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const words = copy.journey.now;

test("each party says the next step in one sentence", async () => {
  for (const [party, line] of [
    ["e_open_air", words.ask],
    ["e_full", words.full],
    ["e_pool_sat", words.waiting("Sofia")],
    ["e_key_open", words.confirm("Dimitris")],
    ["e_door_live", words.near("Kwame")],
    ["e_simple_in", words.nearNoBell],
  ] as const) {
    await openApp(`/event/${party}`, "alexp");
    expect(await screen.findByText(line, {}, slow)).toBeOnTheScreen();
    screen.unmount();
  }
});

test("a guest who walked in with others checks in with one tap, and the host sees it", async () => {
  await openApp("/event/e_door_live", "alexp");
  fireEvent.press(await screen.findByText(copy.journey.checkIn, {}, slow));
  expect(await screen.findByText(words.hereEarly, {}, slow)).toBeOnTheScreen();
  let here: EventMember[] = [];
  getApi().subscribeMembers("e_door_live", (all) => (here = all), () => {})();
  expect(here.find((m) => m.userId === "u_me")!.checkedInAt).not.toBeNull();
});

test("live mode asks a guest to check in, and a host never", async () => {
  await openApp("/event/e_door_live/live", "alexp");
  expect(await screen.findByText(copy.live.areYouHere, {}, slow)).toBeOnTheScreen();
  screen.unmount();
  await openApp("/event/e_host_live/live", "alexp");
  expect(await screen.findByText(copy.live.haveArrived(2, 10), {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText(copy.live.areYouHere)).toBeNull();
});

test("who is downstairs reaches the host on any page, and one tap says I'm going", async () => {
  const take = jest.spyOn(getApi(), "takeRing");
  await openApp("/guide", "alexp");
  const ring = await screen.findByLabelText(/^Babis is downstairs\./, {}, slow);
  expect(ring).toBeOnTheScreen();
  fireEvent.press(screen.getByText(copy.atTheDoor.illGetIt));
  await pass(1500);
  expect(take).toHaveBeenCalledTimes(1);
  expect(currentPath()).toBe("/event/e_host_live/live");
});

test("a party kept simple has no photos, games, bell or knock anywhere", async () => {
  await openApp("/event/e_simple_in", "alexp");
  await screen.findByText(words.nearNoBell, {}, slow);
  expect(screen.queryByText(copy.atTheDoor.imDownstairs)).toBeNull();
  screen.unmount();
  await openApp("/event/e_simple_in/live", "alexp");
  await screen.findByText(copy.live.areYouHere, {}, slow);
  expect(screen.queryByText("Wall")).toBeNull();
  expect(screen.queryByText("Take a photo")).toBeNull();
  expect(screen.queryByText("Play something together")).toBeNull();
  screen.unmount();
  await openApp("/event/e_simple_in/games", "alexp");
  expect(await screen.findByText(copy.features.noGamesHere, {}, slow)).toBeOnTheScreen();
});

test("a friend on Tipsy gets a code of their own as a message", async () => {
  const send = jest.spyOn(getApi(), "sendMessage");
  await openApp("/event/e_host_one/invites", "alexp");
  fireEvent.press((await screen.findAllByRole("button", { name: /^Invite / }, slow))[0]!);
  expect(await screen.findByText(copy.codeCard.sent, {}, slow)).toBeOnTheScreen();
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0]![1].text).toMatch(/Backgammon and Bad Wine/);
});

test("Home says what can't wait, and explains itself only to who is new", async () => {
  await openApp("/home", "alexp");
  expect(await screen.findByText(copy.nowCard.rightNow, {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText(copy.firstSteps.howAPartyWorks)).toBeNull();
  screen.unmount();
  storage.delete(StorageKeys.firstSteps);
  await openApp("/home", "newbie");
  expect(await screen.findByText(copy.firstSteps.howAPartyWorks, {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText(copy.firstSteps.hide));
  await pass(500);
  expect(screen.queryByText(copy.firstSteps.howAPartyWorks)).toBeNull();
  screen.unmount();
  await openApp("/home", "newbie");
  await pass(1500);
  expect(screen.queryByText(copy.firstSteps.howAPartyWorks)).toBeNull();
});

test("a long list shows its first few, and the rest on a tap", async () => {
  await openApp("/chats", "alexp");
  const more = await screen.findByText(/^\d+ chats where nobody wrote yet$/, {}, slow);
  fireEvent.press(more);
  await pass(300);
  expect(screen.queryByText(/^\d+ chats where nobody wrote yet$/)).toBeNull();
});

test("the guide has the whole way for guests and for hosts", async () => {
  await openApp("/guide", "alexp");
  expect(await screen.findByText(copy.explain.stepByStep.guest[3]!, {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByRole("tab", { name: copy.explain.hostingOne }));
  expect(await screen.findByText(copy.explain.stepByStep.host[4]!)).toBeOnTheScreen();
});

test("editing an old party sends what is switched off only when it changed", async () => {
  await openApp("/home", "alexp");
  const before = (await settle(getApi().getEvent("e_host_simple"))) as TipsyEvent;
  expect(before.off).toEqual(["wall", "games", "bell", "knock"]);
  await settle(getApi().updateEvent("e_host_simple", { off: [] }));
  expect(((await settle(getApi().getEvent("e_host_simple"))) as TipsyEvent).off).toEqual([]);
});

test("one tap leaves a party with only its list, address and chat, and one brings it all back", async () => {
  await openApp("/event/e_house_next/edit", "alexp");
  fireEvent.press(await screen.findByText(copy.editParty.extras, {}, slow));
  fireEvent.press(await screen.findByText(copy.features.keepItSimple, {}, slow));
  fireEvent.press(await screen.findByText(copy.features.allOff, {}, slow));
  expect(await screen.findByText(copy.features.onlyTheBasics, {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByText(copy.editParty.saveChanges));
  await pass(2000);
  expect((await settle(getApi().getEvent("e_house_next")))?.off).toEqual(["wall", "games", "bell", "knock"]);
  screen.unmount();

  await openApp("/event/e_host_simple/edit", "alexp");
  fireEvent.press(await screen.findByText(copy.editParty.extras, {}, slow));
  fireEvent.press(await screen.findByText(copy.features.keepItSimple, {}, slow));
  fireEvent.press(await screen.findByText(copy.features.allOn, {}, slow));
  expect(await screen.findByText(copy.features.everythingIsOn, {}, slow)).toBeOnTheScreen();
});

test("nobody swipes past their own party", async () => {
  await openApp("/clips", "alexp");
  await screen.findByText(copy.clips.partiesNearYou, {}, slow);
  await pass(1000);
  // A page is as large as the screen, and a test has none: what it was given is what counts.
  const { reels } = screen.UNSAFE_getByType(ClipPager).props as unknown as { reels: { event: TipsyEvent }[] };
  const hosts = reels.map(({ event }) => event.hostId);
  expect(hosts.length).toBeGreaterThan(3);
  expect(hosts).not.toContain("u_me");
});
