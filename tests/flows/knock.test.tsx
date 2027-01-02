import * as Haptics from "expo-haptics";
import { AppState } from "react-native";
import { act, fireEvent, screen, within } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { AppError } from "@/services/errors";
import { knockOnce } from "@/utils/haptics";
import { freshPhone, openApp, settle } from "../app";

jest.mock("@/utils/haptics", () => ({ knockKnock: jest.fn(), knockOnce: jest.fn() }));

beforeEach(freshPhone);
afterEach(() => jest.restoreAllMocks());

const PARTY = "/event/e_soon_karaoke";
const slow = { timeout: 5000 };
const knocks = knockOnce as jest.Mock;
/** In steps: React only draws, and starts what follows from it, between them. */
async function wait(ms: number) {
  for (let left = ms; left > 0 || left === ms; left -= 200) {
    await act(() => jest.advanceTimersByTimeAsync(Math.min(200, Math.max(0, left))));
  }
}
const dots = () => screen.queryAllByTestId("knock-dot", { includeHiddenElements: true });
const letIn = () => screen.queryByLabelText("Rania let you in");

const openSheet = async () => {
  fireEvent.press(await screen.findByRole("button", { name: /^Ask for a spot/ }));
  // Folded away: nobody needs one.
  fireEvent.press(await screen.findByText("Add a knock"));
  await screen.findByLabelText(/^Knock, optional/);
};

/** Taps on the door, each this long after the one before. */
async function knock(...gaps: number[]) {
  let at = 1000;
  for (const gap of [0, ...gaps]) {
    at += gap;
    await wait(gap);
    fireEvent(screen.getByLabelText(/^Knock, optional/), "touchStart", {
      nativeEvent: { timestamp: at, locationX: 20, locationY: 40 },
    });
  }
}

/** When something was called from now on, counted from the first time. A timer of 0 ms takes 1. */
function clock(fn: jest.Mock) {
  const at: number[] = [];
  fn.mockImplementation(() => void at.push(Date.now()));
  return () => at.map((t) => Math.round((t - at[0]!) / 10) * 10);
}

test("a knock plays back as it was, goes along, and the host feels the same", async () => {
  await openApp(PARTY, "alexp");
  await openSheet();
  await knock(350, 150, 600);
  expect(screen.getByLabelText("Knock, optional. 4 knocks recorded")).toBeOnTheScreen();
  const felt = clock(knocks);
  expect(await screen.findByText("That's your knock", {}, slow)).toBeOnTheScreen();
  await wait(2000);
  expect(felt()).toEqual([0, 350, 500, 1100]);

  const asked = jest.spyOn(getApi(), "requestToJoin");
  fireEvent.press(screen.getByText("Send request"));
  fireEvent.press(await screen.findByText("I'll check myself", {}, slow));
  expect(asked.mock.calls[0]![4]).toMatchObject({ knock: [350, 150, 600] });
  expect(await screen.findByLabelText("Your knock, 4 knocks", {}, slow)).toBeOnTheScreen();
  screen.unmount();

  await openApp(`${PARTY}/requests`, "rania");
  const button = await screen.findByLabelText("Play Alex's knock, 4 knocks");
  const inHand = clock(knocks);
  await wait(3000);
  expect(inHand()).toEqual([]);
  fireEvent.press(button);
  await wait(3000);
  expect(inHand()).toEqual([0, 350, 500, 1100]);

  const answer = jest.spyOn(Haptics, "notificationAsync");
  fireEvent.press(screen.getByText("Let in"));
  await screen.findByText("Alex Papadopoulos is in", {}, slow);
  expect(screen.getByText("Nobody waiting")).toBeOnTheScreen();
  expect(answer.mock.calls).toEqual([[Haptics.NotificationFeedbackType.Success]]);
  screen.unmount();

  // Mine, a breath, and two from inside.
  const yes = clock(knocks);
  await openApp(PARTY, "alexp");
  expect(letIn()).toBeOnTheScreen();
  await wait(7000);
  expect(yes()).toEqual([0, 350, 500, 1100, 1520, 1690]);
  expect(letIn()).toBeNull();
  expect(screen.getByText("Archelaou 17, Pangrati")).toBeOnTheScreen();
  screen.unmount();

  await openApp(PARTY, "alexp");
  expect(letIn()).toBeNull();
  expect(screen.getByText("You're in")).toBeOnTheScreen();
});

test("the ninth tap does nothing, and a knock can be cleared", async () => {
  await openApp(PARTY, "alexp");
  await openSheet();
  knocks.mockClear();
  await knock(100, 100, 100, 100, 100, 100, 100, 100, 100);
  expect(knocks).toHaveBeenCalledTimes(8);
  expect(dots()).toHaveLength(8);
  fireEvent.press(await screen.findByLabelText("Clear your knock", {}, slow));
  expect(screen.getByText("Add a knock")).toBeOnTheScreen();
  // The playback ends with it.
  knocks.mockClear();
  await wait(3000);
  expect(knocks).not.toHaveBeenCalled();
});

test("asking without a knock looks the same to the host", async () => {
  await openApp(PARTY, "alexp");
  const asked = jest.spyOn(getApi(), "requestToJoin");
  await openSheet();
  fireEvent.press(screen.getByText("Send request"));
  await screen.findByText("I'll check myself", {}, slow);
  expect(asked.mock.calls[0]![4]).toMatchObject({ knock: null });
  screen.unmount();
  await openApp(`${PARTY}/requests`, "rania");
  expect(await screen.findByText("Alex Papadopoulos")).toBeOnTheScreen();
  expect(screen.queryByLabelText(/'s knock/)).toBeNull();
});

test("when sending fails, knock and message are still there", async () => {
  await openApp(PARTY, "alexp");
  await openSheet();
  await knock(300);
  fireEvent.changeText(screen.getByLabelText(/^Message to the host/), "I bring ice");
  jest.spyOn(getApi(), "requestToJoin").mockRejectedValue(new AppError("No signal"));
  fireEvent.press(screen.getByText("Send request"));
  expect((await screen.findAllByText("No signal", {}, slow)).length).toBeGreaterThan(0);
  expect(screen.getByDisplayValue("I bring ice")).toBeOnTheScreen();
  expect(dots()).toHaveLength(2);
});

test("a broken knock is short, and leaving stops it", async () => {
  await openApp("/event/e_host_busy/requests", "alexp");
  const fast = await screen.findByLabelText("Play Kim's knock, 1 knock");
  expect(within(fast).getAllByTestId("knock-dot", { includeHiddenElements: true })).toHaveLength(1);
  fireEvent.press(await screen.findByLabelText("Play Ελένη's knock, 4 knocks"));
  knocks.mockClear();
  await wait(1000);
  expect(knocks).toHaveBeenCalledTimes(2);
  screen.unmount();
  await wait(5000);
  expect(knocks).toHaveBeenCalledTimes(2);
});

test("a yes that comes while I look opens the door, and a tap skips it", async () => {
  await openApp("/event/e_pool_sat", "alexp");
  expect(await screen.findByLabelText("Your knock, 6 knocks")).toBeOnTheScreen();
  await settle(getApi().respondToRequest("e_pool_sat_u_me", "approved"));
  const door = await screen.findByLabelText("Sofia let you in", {}, slow);
  // Behind it, nothing can be reached.
  expect(screen.queryByLabelText("Party chat")).toBeNull();
  fireEvent.press(door);
  await wait(400);
  expect(screen.queryByLabelText("Sofia let you in")).toBeNull();
  expect(screen.getByLabelText("Party chat")).toBeOnTheScreen();
  knocks.mockClear();
  await wait(4000);
  expect(knocks).not.toHaveBeenCalled();
});

test("the door waits until somebody looks", async () => {
  const listeners = new Set<(state: string) => void>();
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    listeners.add(listener as (state: string) => void);
    return { remove: () => listeners.delete(listener as (state: string) => void) } as never;
  });
  const go = (state: string) => act(() => [...listeners].forEach((tell) => tell(state)));
  await openApp("/event/e_pool_sat", "alexp");
  go("background");
  knocks.mockClear();
  await settle(getApi().respondToRequest("e_pool_sat_u_me", "approved"));
  await wait(3000);
  expect(knocks).not.toHaveBeenCalled();
  go("active");
  await wait(1000);
  expect(knocks).toHaveBeenCalled();
  // Put away halfway: it stops, and begins again.
  go("background");
  knocks.mockClear();
  await wait(3000);
  expect(knocks).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Sofia let you in")).toBeOnTheScreen();
  go("active");
  await wait(6500);
  expect(knocks).toHaveBeenCalledTimes(8);
  expect(screen.queryByLabelText("Sofia let you in")).toBeNull();
});

test("a yes from the city, a no, and an old yes", async () => {
  await openApp("/event/e_yes_new", "alexp");
  expect(letIn()).toBeOnTheScreen();
  screen.unmount();
  const never = async (id: string) => {
    knocks.mockClear();
    await openApp(`/event/${id}`, "alexp");
    await wait(2000);
    expect(screen.queryByLabelText(/let you in$/)).toBeNull();
    expect(knocks).not.toHaveBeenCalled();
    screen.unmount();
  };
  await never("e_boat_sat");
  await never("e_techno_wh");
  await never("e_afterparty");
});
