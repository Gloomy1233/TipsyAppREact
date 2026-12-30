import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import type { NeighbourNote } from "@/types/models";
import { liftNoteHtml, neighbourUrl, neighbourView, qrPath } from "@/utils/liftNote";
import { freshPhone, openApp } from "../app";

beforeEach(freshPhone);

const slow = { timeout: 5000 };
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

it("prints a time and a code, and nothing about who or where", () => {
  expect(neighbourUrl("Lift2demoHostLive001", "")).toBeNull();
  const url = neighbourUrl("Lift2demoHostLive001", "https://example.web.app/")!;
  expect(url).toBe("https://example.web.app/#Lift2demoHostLive001");
  const html = liftNoteHtml("03:00", url);
  expect(html).toContain("03:00");
  expect(html).toContain(qrPath(url).d);
  expect(html).not.toMatch(/Tipsy|Alex|Veikou|Koukaki|floor/i);
});

it("has no buttons before, after, paused or closed", () => {
  const now = Date.now();
  const note: NeighbourNote = { token: "t", startsAt: now - 1000, endsAt: now + 1000, answer: null, seenAt: null, mutedUntil: null, closed: false };
  const kind = (patch: Partial<NeighbourNote>) => neighbourView({ ...note, ...patch }, [], now).kind;
  expect([kind({}), kind({ startsAt: now + 1 }), kind({ endsAt: now }), kind({ mutedUntil: now + 1 }), kind({ closed: true })]).toEqual(["open", "early", "over", "resting", "gone"]);
});

it("a neighbour says it, the host answers, and the neighbour reads it", async () => {
  await openApp("/event/e_host_late/neighbours", "alex.m");
  fireEvent.press(await screen.findByText("Make the note", {}, slow));
  await wait(1500);
  expect(screen.getByLabelText("Print")).toBeDisabled();
  fireEvent.press(await screen.findByText("See it as your neighbour"));
  fireEvent.press(await screen.findByText("A bit loud", {}, slow));
  await wait(1000);
  expect(await screen.findByText(/^Someone told them at/)).toBeOnTheScreen();
  expect(screen.queryByText("A bit loud")).toBeNull();
  let token = "";
  getApi().subscribeLiftNote("e_host_late", (n) => (token = n!.token))();

  await openApp("/event/e_host_late/live", "alex.m");
  expect(await screen.findByText(/^A neighbour, .*: a bit loud$/, {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Turning it down"));
  await wait(1000);
  await openApp(`/neighbour/${token}`, "alex.m");
  expect(await screen.findByText(/They're turning it down/, {}, slow)).toBeOnTheScreen();
});
