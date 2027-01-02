/** The second of the yes: the door that opens once, when a host lets me in. */
import * as Haptics from "expo-haptics";
import { AppState } from "react-native";
import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { twoTaps } from "@/utils/haptics";
import { freshPhone, openApp, settle } from "../app";

jest.mock("@/utils/haptics", () => ({ twoTaps: jest.fn() }));

beforeEach(freshPhone);
afterEach(() => jest.restoreAllMocks());

const PARTY = "/event/e_soon_karaoke";
const slow = { timeout: 5000 };
const taps = twoTaps as jest.Mock;
/** In steps: React only draws, and starts what follows from it, between them. */
async function wait(ms: number) {
  for (let left = ms; left > 0 || left === ms; left -= 200) {
    await act(() => jest.advanceTimersByTimeAsync(Math.min(200, Math.max(0, left))));
  }
}
const letIn = () => screen.queryByLabelText("Rania let you in");

test("asked, let in, and the door opens once", async () => {
  await openApp(PARTY, "alexp");
  fireEvent.press(await screen.findByRole("button", { name: /^Ask for a spot/ }));
  // A message, friends, and that's it: there is no rhythm to tap any more.
  await screen.findByText("Send request", {}, slow);
  expect(screen.queryByText(/knock/i)).toBeNull();
  const asked = jest.spyOn(getApi(), "requestToJoin");
  fireEvent.press(screen.getByText("Send request"));
  fireEvent.press(await screen.findByText("I'll check myself", {}, slow));
  expect(asked.mock.calls[0]![4]).not.toHaveProperty("knock");
  screen.unmount();

  await openApp(`${PARTY}/requests`, "rania");
  const answer = jest.spyOn(Haptics, "notificationAsync");
  fireEvent.press(await screen.findByText("Let in", {}, slow));
  await screen.findByText("Alex Papadopoulos is in", {}, slow);
  expect(screen.getByText("Nobody waiting")).toBeOnTheScreen();
  expect(answer.mock.calls).toEqual([[Haptics.NotificationFeedbackType.Success]]);
  screen.unmount();

  taps.mockClear();
  await openApp(PARTY, "alexp");
  expect(letIn()).toBeOnTheScreen();
  await wait(5000);
  expect(taps).toHaveBeenCalledTimes(1);
  expect(letIn()).toBeNull();
  expect(screen.getByText("Archelaou 17, Pangrati")).toBeOnTheScreen();
  screen.unmount();

  await openApp(PARTY, "alexp");
  expect(letIn()).toBeNull();
  expect(screen.getByText("You're in")).toBeOnTheScreen();
});

test("a yes that comes while I look opens the door, and a tap skips it", async () => {
  await openApp("/event/e_pool_sat", "alexp");
  await screen.findByText("Take my request back", {}, slow);
  await settle(getApi().respondToRequest("e_pool_sat_u_me", "approved"));
  const door = await screen.findByLabelText("Sofia let you in", {}, slow);
  // Behind it, nothing can be reached.
  expect(screen.queryByLabelText("Party chat")).toBeNull();
  fireEvent.press(door);
  await wait(400);
  expect(screen.queryByLabelText("Sofia let you in")).toBeNull();
  expect(screen.getByLabelText("Party chat")).toBeOnTheScreen();
  taps.mockClear();
  await wait(4000);
  expect(taps).not.toHaveBeenCalled();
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
  taps.mockClear();
  await settle(getApi().respondToRequest("e_pool_sat_u_me", "approved"));
  await wait(3000);
  expect(taps).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Sofia let you in")).toBeOnTheScreen();
  go("active");
  await wait(5000);
  expect(taps).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText("Sofia let you in")).toBeNull();
});

test("a yes from the city, a no, and an old yes", async () => {
  await openApp("/event/e_yes_new", "alexp");
  expect(letIn()).toBeOnTheScreen();
  screen.unmount();
  const never = async (id: string) => {
    taps.mockClear();
    await openApp(`/event/${id}`, "alexp");
    await wait(2000);
    expect(screen.queryByLabelText(/let you in$/)).toBeNull();
    expect(taps).not.toHaveBeenCalled();
    screen.unmount();
  };
  await never("e_boat_sat");
  await never("e_techno_wh");
  await never("e_afterparty");
});
