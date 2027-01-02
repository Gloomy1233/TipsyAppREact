import { AppState, Linking } from "react-native";
import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { AppError } from "@/services/errors";
import { useAuthStore } from "@/store/authStore";
import { usePingStore } from "@/store/pingStore";
import { currentPath, freshPhone, openApp, settle } from "../app";
import { phone } from "../phone";

beforeEach(freshPhone);
afterEach(() => jest.restoreAllMocks());

const slow = { timeout: 5000 };
const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const ANSWER = "answer:e_soon_karaoke_u_me";

async function ask(event = "e_soon_karaoke") {
  await openApp(`/event/${event}`, "alexp");
  fireEvent.press(await screen.findByRole("button", { name: /^Ask for a spot/ }));
  fireEvent.press(await screen.findByText("Send request"));
  await screen.findByText(/has your request\. (Now|You)/, {}, slow);
}

test("nobody is asked about pings before the first request, and the answer pings", async () => {
  await openApp("/home", "alexp");
  screen.unmount();
  await ask();
  expect(phone.asked).toBe(0);
  expect(screen.getByText(/You find the answer under the bell/)).toBeOnTheScreen();
  expect(screen.getByText("Want to know when Rania answers?")).toBeOnTheScreen();
  expect(phone.alarms.has(ANSWER)).toBe(false);

  fireEvent.press(screen.getByText("Tell me"));
  expect(await screen.findByText(/^We send you a message/, {}, slow)).toBeOnTheScreen();
  expect(phone.asked).toBe(1);
  const ping = phone.alarms.get(ANSWER)!;
  expect(ping.title).toBe("You're in");
  expect(ping.body).not.toContain("Archelaou");
  expect(ping.data).toMatchObject({ eventId: "e_soon_karaoke" });
});

test("the guest sees that the host looked, and then the door opens", async () => {
  await ask();
  fireEvent.press(screen.getByText("I'll check myself"));
  expect(await screen.findByText("Rania hasn't seen this yet", {}, slow)).toBeOnTheScreen();
  expect(await screen.findByText("Rania has seen it", {}, slow)).toBeOnTheScreen();
  await pass(17_000);
  expect(await screen.findByText("The address", {}, slow)).toBeOnTheScreen();
  expect(phone.asked).toBe(0);
});

test("a host who is faster than the sheet: nothing left to promise", async () => {
  await ask();
  await pass(21_000);
  expect(await screen.findByText("Rania has answered", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText("Tell me")).toBeNull();
  expect(screen.queryByText(/You find the answer under the bell/)).toBeNull();
  fireEvent.press(screen.getByText("Back to the party"));
  expect(phone.asked).toBe(0);
});

test("the sheet is gone when someone comes back from another app", async () => {
  const away = jest.spyOn(AppState, "addEventListener");
  await ask();
  fireEvent.press(screen.getByText("Tell me"));
  await screen.findByText(/^We send you a message/, {}, slow);
  act(() => away.mock.calls.forEach(([, tell]) => tell("background")));
  await pass(1000);
  expect(screen.queryByText(/^We send you a message/)).toBeNull();
});

test("whoever wants to check themselves isn't asked again", async () => {
  await ask();
  fireEvent.press(screen.getByText("I'll check myself"));
  await pass(1000);
  screen.unmount();
  await ask("e_open_air");
  expect(screen.queryByText("Tell me")).toBeNull();
  expect(screen.getByText("Back to the party")).toBeOnTheScreen();
});

test("a phone that says no is asked once, and Settings say where to change it", async () => {
  phone.reply = "denied";
  await ask();
  fireEvent.press(screen.getByText("Tell me"));
  expect(await screen.findByText("Back to the party", {}, slow)).toBeOnTheScreen();
  expect(screen.getByText(/You find the answer under the bell/)).toBeOnTheScreen();
  expect(phone.alarms.size).toBe(0);
  screen.unmount();
  await openApp("/settings", "alexp");
  expect(await screen.findByText("Your phone blocks our notifications", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText("Direct messages")).toBeNull();
  expect(phone.asked).toBe(1);

  // The phone won't ask a third time, so its own settings are the way.
  const settings = jest.spyOn(Linking, "openSettings").mockResolvedValue();
  phone.canAskAgain = false;
  fireEvent.press(screen.getByText("Your phone blocks our notifications"));
  await pass(500);
  expect(settings).toHaveBeenCalledTimes(1);
  // It can still ask: only now, because someone wanted it.
  phone.canAskAgain = true;
  phone.reply = "granted";
  fireEvent.press(screen.getByText("Your phone blocks our notifications"));
  expect(await screen.findByText("Direct messages", {}, slow)).toBeOnTheScreen();
  expect(phone.asked).toBe(2);
});

test("a host's look reaches the guest", async () => {
  await ask("e_open_air");
  await pass(10_000);
  screen.unmount();
  await openApp("/requests", "alexp");
  // The other one waiting is seeded as seen.
  expect(await screen.findByText("Maria hasn't seen this yet")).toBeOnTheScreen();
  expect(screen.getByText("Sofia has seen it")).toBeOnTheScreen();
  screen.unmount();
  await openApp("/event/e_open_air/requests", "maria.k");
  expect(await screen.findByText("Alex Papadopoulos")).toBeOnTheScreen();
  await pass(2500);
  screen.unmount();
  await openApp("/event/e_open_air", "alexp");
  expect(await screen.findByText("Maria has seen it", {}, slow)).toBeOnTheScreen();
});

test("switches in Settings silence reminders and answers", async () => {
  phone.allow();
  await openApp("/settings", "alexp");
  await pass(1000);
  expect([...phone.alarms.keys()].some((key) => key.startsWith("start:"))).toBe(true);
  fireEvent.press(await screen.findByLabelText(/^Parties\. You're in/));
  await pass(1000);
  expect(phone.alarms.size).toBe(0);
  screen.unmount();
  await ask();
  expect(phone.alarms.has(ANSWER)).toBe(false);
});

test("signing out takes this phone off, and nothing is left for the next person", async () => {
  phone.allow();
  await openApp("/home", "alexp");
  await pass(1000);
  expect(phone.alarms.size).toBeGreaterThan(0);
  const remove = jest.spyOn(getApi(), "removePushToken");

  // Without a signal the server would go on pinging this phone.
  remove.mockRejectedValueOnce(new AppError("offline", "offline"));
  await expect(settle(useAuthStore.getState().signOut())).rejects.toThrow(/still come to this phone/);
  expect(useAuthStore.getState().userId).toBe("u_me");

  await settle(useAuthStore.getState().signOut());
  await pass(1000);
  expect(remove).toHaveBeenLastCalledWith("u_me", "demo-phone");
  expect(phone.alarms.size).toBe(0);
});

test("a tap opens the place, also when it starts the app, and nobody is pinged about the open screen", async () => {
  phone.allow();
  phone.last = phone.response({ eventId: "e_pool_sat" });
  await openApp("/", "alexp");
  await pass(1000);
  expect(currentPath()).toBe("/event/e_pool_sat");
  expect(await phone.shows({ eventId: "e_pool_sat" })).toBe(false);
  expect(await phone.shows({ chatId: "c_dm_maria" })).toBe(true);

  act(() => phone.tap({ chatId: "c_dm_maria" }));
  await pass(500);
  expect(currentPath()).toBe("/chat/c_dm_maria");
  expect(await phone.shows({ chatId: "c_dm_maria" })).toBe(false);
  // Put away while on that screen: now it is news.
  const before = AppState.currentState;
  AppState.currentState = "background";
  expect(await phone.shows({ chatId: "c_dm_maria" })).toBe(true);
  AppState.currentState = before;
});

test("a host is asked after publishing", async () => {
  await openApp("/event/e_host_empty?published=1", "alexp");
  expect(await screen.findByText("Want to know when someone asks to come?", {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Tell me"));
  await pass(1000);
  expect(phone.asked).toBe(1);
  expect(screen.queryByText("Want to know when someone asks to come?")).toBeNull();
});

test("whoever only writes is asked in Chats, and once", async () => {
  await openApp("/chats", "alexp");
  expect(await screen.findByText("Want to know when somebody writes?", {}, slow)).toBeOnTheScreen();
  expect(phone.asked).toBe(0);
  fireEvent.press(screen.getByText("Tell me"));
  await pass(1000);
  expect(phone.asked).toBe(1);
  expect(screen.queryByText("Want to know when somebody writes?")).toBeNull();
  expect(usePingStore.getState()).toMatchObject({ access: "granted", reachable: true, trouble: null });
});

test("whoever looks into Chats themselves isn't asked there again", async () => {
  await openApp("/chats", "alexp");
  fireEvent.press(await screen.findByText("I'll check myself", {}, slow));
  await pass(500);
  screen.unmount();
  await openApp("/chats", "alexp");
  await pass(1000);
  expect(screen.queryByText("Want to know when somebody writes?")).toBeNull();
  expect(phone.asked).toBe(0);
});

test("a phone the server doesn't know yet says so in Settings, and connects on a tap", async () => {
  const add = jest.spyOn(getApi(), "addPushToken");
  // Once when the app opens, and once more on the first tap.
  add.mockRejectedValueOnce(new AppError("No signal", "offline")).mockRejectedValueOnce(new AppError("No signal", "offline"));
  phone.allow();
  await openApp("/settings", "alexp");
  expect(await screen.findByText("This phone isn't connected yet", {}, slow)).toBeOnTheScreen();
  expect(screen.getByText(/Tap to try again\. \(offline\)/)).toBeOnTheScreen();
  fireEvent.press(screen.getByText("This phone isn't connected yet"));
  expect(await screen.findByText(/^It didn't work\./, {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getAllByText("This phone isn't connected yet")[0]!);
  await pass(1500);
  expect(add).toHaveBeenCalledTimes(3);
  expect(screen.queryByText(/Tap to try again/)).toBeNull();
  expect(usePingStore.getState()).toMatchObject({ reachable: true, trouble: null });
});
