import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import type { Ending } from "@/types/models";
import { winnerOf } from "@/utils/night";
import { currentPath, freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);

const slow = { timeout: 5000 };
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const endingOf = (id: string) => {
  let found: Ending | null = null;
  getApi().subscribeEnding(id, (e) => (found = e))();
  return found as Ending | null;
};

it("picks the most wanted song, and the host's first in a tie or without votes", () => {
  const options = ["a", "b", "c"].map((id) => ({ id, label: id }));
  expect(winnerOf(options, { b: 2, c: 1 })).toBe("b");
  expect(winnerOf(options, { b: 2, c: 2, a: 2 })).toBe("a");
  expect(winnerOf(options, {})).toBe("a");
  expect(winnerOf([], {})).toBeNull();
});

it("starts with a hold, not with a tap, and can be taken back", async () => {
  await openApp("/event/e_host_late/live", "alex.m");
  const button = await screen.findByLabelText("Announce three last songs", {}, slow);
  fireEvent.press(button);
  expect(screen.queryByText("What could be the last song?")).toBeNull();
  fireEvent(button, "longPress");
  fireEvent.changeText(await screen.findByLabelText("Song 1"), "Heroes");
  fireEvent.press(screen.getAllByText("Three songs left").at(-1)!);
  await wait(1500);
  expect(endingOf("e_host_late")).toMatchObject({ songsLeft: 3, options: [{ label: "Heroes" }] });
  fireEvent.press(await screen.findByText("Not yet"));
  await wait(1500);
  expect(endingOf("e_host_late")).toBeNull();
});

it("a tie gives the host's first song", async () => {
  await openApp("/event/e_host_tie/live", "alex.m");
  fireEvent.press(await screen.findByText("Next song", {}, slow));
  await wait(1500);
  expect(endingOf("e_host_tie")).toMatchObject({ songsLeft: 1, winnerId: "s0" });
});

it("slips out with a note that waits for the morning", async () => {
  await openApp("/event/e_job_now/live", "alex.m");
  fireEvent.press(await screen.findByText("Leave the party", {}, slow));
  expect(await screen.findByText("Heading home? Nobody gets told.")).toBeOnTheScreen();
  fireEvent.press(screen.getByText("I danced too much"));
  fireEvent.press(screen.getByText("Leave the note"));
  await wait(1500);
  expect(currentPath()).toBe("/home");
  const mine = await settle(getApi().getFarewell("e_job_now", "u_me"));
  expect(mine).toMatchObject({ note: "I danced too much" });
  expect(mine!.deliverAt).toBeGreaterThan(Date.now());
});
