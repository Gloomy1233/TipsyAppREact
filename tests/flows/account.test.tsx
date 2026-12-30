import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { AppError } from "@/services/errors";
import { currentPath, freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);
afterEach(() => jest.restoreAllMocks());

const slow = { timeout: 5000 };

test("blocking someone ends it on both sides, and can be undone", async () => {
  await openApp("/user/u_maria", "alexp");
  fireEvent.press(await screen.findByLabelText("More about Maria"));
  fireEvent.press(await screen.findByText("Block Maria"));
  expect(await screen.findByText("Block Maria?", {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getAllByText("Block Maria").at(-1)!);
  expect(await screen.findByText("Unblock", {}, slow)).toBeOnTheScreen();
  screen.unmount();

  await openApp("/user/u_me", "maria.k");
  expect(await screen.findByText("Nobody here", {}, slow)).toBeOnTheScreen();
  screen.unmount();

  await openApp("/blocked", "alexp");
  expect(await screen.findByText("Marios Kappas", {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText(/^Unblock Maria/));
  await act(() => jest.advanceTimersByTimeAsync(2000));
  screen.unmount();

  await openApp("/user/u_me", "maria.k");
  expect(await screen.findByText("Be friends", {}, slow)).toBeOnTheScreen();
});

test("a deleted account is gone, and its guests hear that the parties are off", async () => {
  await openApp("/settings", "maria.k");
  fireEvent.press(await screen.findByText("Delete my account"));
  expect(await screen.findByText("Delete your account?")).toBeOnTheScreen();
  fireEvent.press(screen.getAllByText("Delete my account").at(-1)!);
  await act(() => jest.advanceTimersByTimeAsync(3000));
  expect(await screen.findByText("Behind one of these doors is your night", {}, slow)).toBeOnTheScreen();
  screen.unmount();

  await openApp("/user/u_maria", "alexp");
  expect(await screen.findByText("Nobody here", {}, slow)).toBeOnTheScreen();
});

test("an account that couldn't be deleted is still there, and says so", async () => {
  jest.spyOn(getApi(), "deleteAccount").mockRejectedValue(new AppError("You're offline.", "offline"));
  await openApp("/settings", "alexp");
  fireEvent.press(await screen.findByText("Delete my account"));
  fireEvent.press((await screen.findAllByText("Delete my account")).at(-1)!);
  expect((await screen.findAllByText("You're offline.", {}, slow)).length).toBeGreaterThan(0);
  expect(currentPath()).toBe("/settings");
});

test("news I switched off stays out of my list, answers to me don't", async () => {
  const quiet = { discoverable: true, allowFriendRequests: true };
  await openApp("/notifications", "alexp");
  const before = screen.getAllByText(/./).length;
  screen.unmount();
  const me = await settle(getApi().getProfile("u_me"));
  await settle(
    getApi().updateProfile("u_me", {
      settings: { ...me!.settings, ...quiet, quiet: ["hosting", "going", "friends", "memories", "nearby"] },
    }),
  );
  await openApp("/notifications", "alexp");
  expect(screen.getAllByText(/./).length).toBeLessThan(before);
  expect(screen.getAllByText(/You're in/).length).toBeGreaterThan(0);
});

test("a muted chat stays quiet", async () => {
  await openApp("/chat/c_dm_petros", "alexp");
  fireEvent.press(await screen.findByLabelText(/^More/));
  fireEvent.press(await screen.findByText(/^Mute/));
  await act(() => jest.advanceTimersByTimeAsync(2000));
  screen.unmount();
  await openApp("/chats", "alexp");
  expect((await screen.findAllByLabelText(/muted/i, {}, slow)).length).toBeGreaterThan(0);
});

test("a friend request is answered in What's new", async () => {
  await openApp("/notifications", "alexp");
  expect(await screen.findByText("Elena Vasili wants to be friends")).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText("Be friends with Elena"));
  expect(await screen.findByText("You're friends now.", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByLabelText("Be friends with Elena")).toBeNull();
});
