import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import type { EventRequest } from "@/types/models";
import { jobsOf, latestJob, newDraft } from "@/utils/eventDraft";
import { freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);

const slow = { timeout: 5000 };
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const requestOf = (eventId: string, userId: string) => {
  let found: EventRequest | undefined;
  getApi().subscribeEventRequests(eventId, (all) => (found = all.find((r) => r.userId === userId)))();
  return found!;
};

describe("when a job may start", () => {
  const at = (hour: number, minute = 0, durationH = 6) => ({ ...newDraft(), startsAt: new Date(2027, 4, 7, hour, minute).getTime(), durationH });
  it("not after midnight, and it ends with the party", () => {
    expect(latestJob(at(21))).toBe(180);
    expect(latestJob(at(18, 0, 2))).toBe(75);
    expect(latestJob(at(1))).toBe(-1);
  });
  it("moves with the party, and a paid one has none", () => {
    expect(jobsOf({ ...at(23), jobs: { music: 120 } })).toEqual({ music: 60 });
    expect(jobsOf({ ...at(21), jobs: { music: 0 }, entryType: "paid" })).toEqual({});
  });
});

it("gives the music back and keeps the spot", async () => {
  await openApp("/event/e_job_soon", "alex.m");
  expect(await screen.findByText("You start the music", {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByText("I can't do it"));
  await wait(1500);
  expect(await screen.findByText("Want a small job?")).toBeOnTheScreen();
  const event = await settle(getApi().getEvent("e_job_soon"));
  expect(event!.jobsTaken).toEqual([]);
  let me: unknown;
  getApi().subscribeMyMembership("e_job_soon", "u_me", (m) => (me = m))();
  expect(me).toMatchObject({ job: null });
});

it("gives the music with the yes, and the door only with a second tap", async () => {
  await openApp("/event/e_host_busy/requests", "alex.m");
  const busy = "e_host_busy";
  expect((await screen.findAllByRole("switch", {}, slow)).length).toBeGreaterThan(0);
  await settle(getApi().respondToRequest(`${busy}_u_luna`, "approved", { withJob: true }));
  expect(requestOf(busy, "u_luna").jobGiven).toBe(true);
  let doorId = "";
  getApi().subscribeEventRequests(busy, (all) => (doorId = all.find((r) => r.job === "door")!.id))();
  await settle(getApi().respondToRequest(doorId, "approved"));
  expect(requestOf(busy, doorId.slice(busy.length + 1)).jobGiven).toBe(false);
  await settle(getApi().giveJob(doorId, true));
  expect(requestOf(busy, doorId.slice(busy.length + 1)).jobGiven).toBe(true);
});

it("rings go to whoever has the door right now", async () => {
  await openApp("/event/e_job_now/live", "alex.m");
  expect(await screen.findByText("Faye is downstairs", {}, slow)).toBeOnTheScreen();
});
