import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);

const slow = { timeout: 5000 };
/** In steps: React only draws, and sets the next timer, between them. */
async function wait(ms: number) {
  for (let left = ms; left > 0; left -= 5000) await act(() => jest.advanceTimersByTimeAsync(Math.min(5000, left)));
}

it("rings from the street, and says who comes down", async () => {
  await openApp("/event/e_door_live/door?ring=1", "alex.m");
  expect(await screen.findByText("Ring Papadakis")).toBeOnTheScreen();
  expect(await screen.findByText("Kwame is coming down", {}, slow)).toBeOnTheScreen();
  await wait(9000);
  expect(await screen.findByText("To the party")).toBeOnTheScreen();
});

it("says so when nobody watches, and refuses a second ring within a minute", async () => {
  await openApp("/event/e_door_silent/door?ring=1", "alex.m");
  expect(await screen.findByText("Nobody is watching the door right now. Ring the bell.", {}, slow)).toBeOnTheScreen();
  await expect(settle(getApi().ringDoor("e_door_silent", "u_me", { plusOnes: 0, knock: null }))).rejects.toThrow(/Give them a minute/);
  await wait(95_000);
  expect(await screen.findByText("Nobody saw it. Try again, or ring the bell.")).toBeOnTheScreen();
});

it("lets the first who taps go down, and checks the guest in", async () => {
  await openApp("/event/e_host_live/live", "alex.m");
  fireEvent.press((await screen.findAllByText("I'll get it", {}, slow)).at(-1)!);
  await wait(1000);
  expect(await screen.findByText("Is it Manos?")).toBeOnTheScreen();
  fireEvent.press(screen.getAllByText("It's them").at(-1)!);
  await wait(1000);
  expect(screen.queryByText("Is it Manos?")).toBeNull();
  let here: number | null | undefined;
  getApi().subscribeMembers("e_host_live", (all) => (here = all.find((m) => m.userId === "u_manos")?.checkedInAt))();
  expect(here).toBeTruthy();
});

test("in live mode everything that waits for the host is in one list, and the night keeps its room", async () => {
  await openApp("/event/e_host_live/live", "alexp");
  const boxOf = (text: RegExp) => {
    let node: ReturnType<typeof screen.getByText> | null = screen.getByText(text);
    while (node && node.type !== ("RCTScrollView" as typeof node.type)) node = node.parent;
    return node;
  };
  await screen.findByText("Babis is downstairs", {}, { timeout: 5000 });
  const box = boxOf(/^Babis is downstairs/);
  expect(box).not.toBeNull();
  // Each had its own place before, and together they pushed the feed, the wall and the guests off the screen.
  expect(boxOf(/^Arrived\?/)).toBe(box);
  expect(boxOf(/^A neighbour, /)).toBe(box);
});
