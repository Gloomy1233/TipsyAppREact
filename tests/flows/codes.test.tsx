import { act, fireEvent, screen } from "expo-router/testing-library";
import { Share } from "react-native";
import { getApi } from "@/services/api";
import type { TipsyEvent } from "@/types/models";
import { inviteText, looksLikeCode } from "@/utils/invite";
import { currentPath, freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);
afterEach(() => jest.restoreAllMocks());

const slow = { timeout: 5000 };
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const counts = async (id: string) => (await settle(getApi().getEvent(id)))!.counts.approved;

it("takes a key typed in lower case", async () => {
  await openApp("/invite", "sofia.laz");
  fireEvent.changeText(await screen.findByLabelText("Your code"), "k7f-2qm");
  fireEvent.press(screen.getByText("Try the code"));
  expect(await screen.findByText("Balcony Aperitivo", {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Yes, put me on the list"));
  await wait(2000);
  expect(currentPath()).toBe("/event/e_people");
});

it.each([
  ["USEDUP", /has been used/],
  ["CLOSED", /doesn't work anymore/],
  ["PASTED", /is over/],
  ["ZZZZZZ", /don't know this code/],
])("says why %s opens nothing", async (code, why) => {
  await openApp(`/invite/${code}`, "alex.m");
  expect((await screen.findAllByText(why, {}, slow)).length).toBeGreaterThan(0);
});

it("sends a friend a key without changing the count, and frees a spot for one who can't come", async () => {
  const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" });
  await openApp("/event/e_people", "alex.m");
  const before = await counts("e_people");
  fireEvent.press(await screen.findByText("Eleni", {}, slow));
  fireEvent.press(await screen.findByText("Send a code"));
  await wait(1500);
  expect(share).toHaveBeenCalledTimes(1);
  expect(await counts("e_people")).toBe(before);

  fireEvent.press(screen.getByText("Petros"));
  fireEvent.press((await screen.findAllByText("Can't come")).at(-1)!);
  await wait(1500);
  expect(await counts("e_people")).toBe(before - 1);
});

it("shares the day and the area, never the street", async () => {
  await openApp("/event/e_people", "alex.m");
  const event = (await settle(getApi().getEvent("e_people"))) as TipsyEvent;
  const text = inviteText(event, "Maria K", "K7F2QM");
  expect(text).toContain("K7F-2QM");
  expect(text).toContain("Koukaki");
  expect(text).not.toContain("Dimitrakopoulou");
  expect(["k7f-2qm", "K7F 2QM"].every(looksLikeCode)).toBe(true);
  expect(["rooftop", "Sofia P", "disco!"].some(looksLikeCode)).toBe(false);
});
