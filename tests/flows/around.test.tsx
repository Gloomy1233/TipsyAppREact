import { router } from "expo-router";
import { act, fireEvent, screen, waitFor } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import { AppError } from "@/services/errors";
import * as geocoding from "@/utils/geocoding";
import { currentPath, freshPhone, openApp } from "../app";

beforeEach(freshPhone);
afterEach(() => jest.restoreAllMocks());

const slow = { timeout: 5000 };
const quiet = () => jest.spyOn(console, "warn").mockImplementation(() => {});

test("a list that can't load says so, and never pretends to be empty", async () => {
  quiet();
  const list = jest
    .spyOn(getApi(), "listDiscoveryEvents")
    .mockRejectedValue(new AppError("You're offline. Try again once you have a signal.", "offline"));
  await openApp("/home", "alexp");
  expect(await screen.findByText("No signal", {}, { timeout: 20_000 })).toBeOnTheScreen();
  expect(screen.queryByText(/^Quiet night/)).toBeNull();
  list.mockRestore();
  fireEvent.press(screen.getByText("Try again"));
  await waitFor(() => expect(screen.queryByText("No signal")).toBeNull(), slow);
  expect((await screen.findAllByText("On now", {}, slow)).length).toBeGreaterThan(0);
});

test("without a location the app says it shows Athens, and no made-up distances", async () => {
  await openApp("/home", "alexp");
  expect(await screen.findByText(/^Showing Athens/)).toBeOnTheScreen();
  expect(screen.queryByText(/\d(m|km)$/)).toBeNull();
});

test("a city can be chosen instead of sharing a location, and stays", async () => {
  jest
    .spyOn(geocoding, "searchAddresses")
    .mockResolvedValue([
      {
        id: "1",
        label: "Thessaloniki, Central Macedonia, Greece",
        address: "Thessaloniki",
        city: "Thessaloniki",
        postalCode: "",
        areaLabel: "Thessaloniki",
        latitude: 40.64,
        longitude: 22.94,
      },
    ]);
  await openApp("/home", "newbie");
  fireEvent.press(await screen.findByText("Set place"));
  const box = await screen.findByLabelText("Or name a city or area");
  fireEvent.changeText(box, "Thessaloniki");
  fireEvent.press(screen.getByLabelText("Search this place"));
  fireEvent.press(await screen.findByText("Central Macedonia, Greece", {}, slow));
  expect(await screen.findByLabelText("Parties: Thessaloniki. Change the place", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText(/^Showing Athens/)).toBeNull();
});

test("my own parties stand at the top of Home, with who is asking", async () => {
  await openApp("/home", "alexp");
  expect(await screen.findByText("Your nights", {}, slow)).toBeOnTheScreen();
  fireEvent.press((await screen.findAllByLabelText(/Yours\. \d+ asking\./, {}, slow))[0]!);
  await act(() => jest.advanceTimersByTimeAsync(1000));
  expect(currentPath()).toMatch(/^\/event\/.+\/requests$/);
});

test("search finds parties by any word, and people who want to be found", async () => {
  await openApp("/search", "alexp");
  const box = await screen.findByLabelText("Search people and parties");
  fireEvent.changeText(box, "ghost");
  expect(await screen.findByText("Nothing for “ghost”", {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Parties"));
  fireEvent.changeText(box, "pangrati karaoke");
  expect(await screen.findByText("Karaoke Without Shame", {}, slow)).toBeOnTheScreen();
});

test("removing a friend asks first", async () => {
  await openApp("/user/u_maria", "alexp");
  fireEvent.press(await screen.findByLabelText("More about Maria"));
  fireEvent.press(await screen.findByText("End friendship"));
  expect(await screen.findByText("Stay friends", {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getAllByText("End friendship").at(-1)!);
  expect(await screen.findByText("Be friends", {}, slow)).toBeOnTheScreen();
});

test("a profile saves without empty links, and a new birthday counts once", async () => {
  const save = jest.spyOn(getApi(), "updateProfile");
  await openApp("/edit-profile", "newbie");
  fireEvent.changeText(await screen.findByLabelText("Instagram"), "@nia");
  fireEvent.press(screen.getByLabelText("Birthday"));
  fireEvent(screen.getByTestId("date-picker"), "change", { type: "set" }, new Date(2000, 5, 1));
  fireEvent.press(screen.getByText("Save profile"));
  expect(await screen.findByText("Looking good", {}, slow)).toBeOnTheScreen();
  expect(save.mock.calls[0]![1].socialLinks).toEqual({ instagram: "nia" });
});

test("settings only promise what they do", async () => {
  await openApp("/settings", "alexp");
  expect(await screen.findByText("Show me in search")).toBeOnTheScreen();
  expect(screen.queryByText("Show my distance")).toBeNull();
  expect(screen.queryByText("Push notifications")).toBeNull();
});

test("signing out leads to Welcome", async () => {
  await openApp("/settings", "alexp");
  fireEvent.press(await screen.findByText("Sign out"));
  fireEvent.press((await screen.findAllByText("Sign out")).at(-1)!);
  await act(() => jest.advanceTimersByTimeAsync(2000));
  expect(await screen.findByText("Behind one of these doors is your night", {}, slow)).toBeOnTheScreen();
});

test("signing out also closes a code that was open", async () => {
  await openApp("/invite/DEMKEY", "alexp");
  expect(await screen.findByText("The Room Behind the Fridge", {}, slow)).toBeOnTheScreen();
  act(() => router.push("/settings"));
  fireEvent.press(await screen.findByText("Sign out", {}, slow));
  fireEvent.press((await screen.findAllByText("Sign out")).at(-1)!);
  await act(() => jest.advanceTimersByTimeAsync(2000));
  expect(await screen.findByText("Behind one of these doors is your night", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText("The Room Behind the Fridge")).toBeNull();
});

test("Explore narrows by night and by words, and always offers a way back", async () => {
  await openApp("/explore", "alexp");
  fireEvent.press(await screen.findByLabelText("Tomorrow"));
  expect(await screen.findByText(/^\d+ part(y|ies)$/, {}, slow)).toBeOnTheScreen();
  fireEvent.changeText(screen.getByLabelText("Search parties, areas and tags"), "zzz");
  expect(await screen.findByText("Nothing matches", {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText("Show on the map"));
  fireEvent.press(await screen.findByText("Clear everything", {}, slow));
  expect(screen.queryByText("Nothing matches")).toBeNull();
  fireEvent.press(screen.getByLabelText("Show as a list"));
  expect(screen.queryByText(/^\d+ part(y|ies)$/)).toBeNull();
});

test("an address that waits for an answer says so, and doesn't blame the signal", async () => {
  await openApp("/event/e_key_open", "alexp");
  expect(await screen.findByText("Still coming?", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText("Address didn't load")).toBeNull();
  await openApp("/event/e_key_later", "alexp");
  expect(await screen.findByText(/^Your key opens /, {}, slow)).toBeOnTheScreen();
  await openApp("/event/e_key_yes", "alexp");
  expect(await screen.findByText("Ymittou 88, Pangrati", {}, slow)).toBeOnTheScreen();
});

test("a comment on a photo goes with the keyboard's own key, like in a chat", async () => {
  await openApp("/media/md5?eventId=e_rooftop_live", "alexp");
  const field = await screen.findByLabelText("Your comment", {}, { timeout: 5000 });
  await act(async () => void fireEvent(field, "submitEditing"));
  fireEvent.changeText(field, "Straight from the keyboard");
  fireEvent(field, "submitEditing");
  expect(await screen.findByText("Straight from the keyboard", {}, { timeout: 5000 })).toBeOnTheScreen();
  expect(field.props.value).toBe("");
});
