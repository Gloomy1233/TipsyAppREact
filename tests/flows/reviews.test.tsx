/** "Would you go to another party of Maria's?", and what hosts see about who asks. */
import { act, fireEvent, screen } from "expo-router/testing-library";
import { copy } from "@/copy";
import { getApi } from "@/services/api";
import type { GuestRecord } from "@/types/models";
import { freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);

const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const press = async (words: string | RegExp) => {
  fireEvent.press(await screen.findByText(words));
  await pass(700);
};
const { refused } = copy;
const mine = (id: string) => settle(getApi().getMyReview(id, "u_me"));

test("one question the day after, three good things at most, and it can be changed", async () => {
  await openApp("/event/e_past_in", "alexp");
  expect(await screen.findByText("Would you go to another party of Artemis's?")).toBeOnTheScreen();
  expect(screen.getByText(/never sees who said what/)).toBeOnTheScreen();
  expect(screen.queryByText("Send")).toBeNull();
  await press("Yes!");
  for (const good of ["I felt safe", "Good music", "I met people"]) await press(good);
  // A fourth doesn't go in.
  await press("Warm welcome");
  await press("Send");
  expect(await mine("e_past_in")).toMatchObject({ again: "yes", good: ["safe", "music", "people"] });
  expect(screen.getByText("You said: Yes!")).toBeOnTheScreen();
  await press("Change it");
  await press("Maybe");
  await press("Save");
  expect(await mine("e_past_in")).toMatchObject({ again: "maybe" });
});

test.each([
  ["too late", "e_past_late", "reviewLate"],
  ["a friend's party", "e_past_friend", "reviewFriend"],
  ["never let in", "e_past_unanswered", "reviewNotThere"],
  ["my own", "e_house_past", "reviewNotThere"],
  ["not over yet", "e_rooftop_live", "reviewEarly"],
] as const)("nobody is asked: %s", async (_why, id, reason) => {
  await openApp(`/event/${id}`, "alexp");
  await pass(1500);
  expect(screen.queryByText(/^Would you go to another party/)).toBeNull();
  await expect(settle(getApi().reviewParty(id, "u_me", { again: "yes", good: [] }))).rejects.toThrow(refused[reason]);
});

test("what I said already is still there", async () => {
  await openApp("/event/e_past_said", "alexp");
  expect(await screen.findByText("You said: Yes!")).toBeOnTheScreen();
});

test("on a host's page: who would come again and why, or that they are new. No stars", async () => {
  await openApp("/user/u_maria", "alexp");
  expect(await screen.findByText("79 of 87 guests would come again")).toBeOnTheScreen();
  expect(screen.getByText("Good music")).toBeOnTheScreen();
  expect(screen.queryByText("I met people")).toBeNull();
  expect(screen.queryByText("4.9")).toBeNull();
});

test("a host sees who shows up, and nothing about who was at too few parties", async () => {
  await openApp("/event/e_host_busy/requests", "alexp");
  await pass(1500);
  let records: Record<string, GuestRecord> = {};
  getApi().subscribeRecords("e_host_busy", (r) => (records = r))();
  // Always there, half of the time, and twice only, which says nothing yet.
  const all = Object.values(records);
  expect(all.some((r) => r.of >= 3 && r.came === r.of)).toBe(true);
  expect(records.u_emmy!.came * 2).toBeLessThanOrEqual(records.u_emmy!.of);
  expect(records.u_kim).toEqual({ came: 2, of: 2 });
  expect(screen.getAllByText(/^Came to \d+ of \d+ parties$/).length).toBeGreaterThan(0);
  expect(screen.queryByText("Came to 2 of 2 parties")).toBeNull();
  // Nobody else may ask.
  const no = jest.fn();
  getApi().subscribeRecords("e_rooftop_live", () => {}, no)();
  expect(no).toHaveBeenCalled();
});
