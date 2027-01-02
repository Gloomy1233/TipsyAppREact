import { act, fireEvent, screen, waitFor } from "expo-router/testing-library";
import { BackHandler } from "react-native";
import { copy } from "@/copy";
import { getApi } from "@/services/api";
import { currentPath, freshPhone, openApp } from "../app";

beforeEach(freshPhone);
afterEach(() => jest.restoreAllMocks());

const slow = { timeout: 5000 };
const next = () => fireEvent.press(screen.getByText("Continue"));

/** What the address search answers. */
const nominatim = () =>
  jest.spyOn(global, "fetch").mockImplementation(
    async () =>
      ({
        ok: true,
        json: async () => [
          {
            place_id: 1,
            display_name: "5, Veikou, Koukaki, Athens, 117 42, Greece",
            lat: "37.9655",
            lon: "23.7262",
            address: { road: "Veikou", house_number: "5", suburb: "Koukaki", city: "Athens", postcode: "117 42" },
          },
        ],
      }) as Response,
  );

const basics = () => {
  fireEvent.changeText(screen.getByPlaceholderText(/^Neon Nights/), "Tuesday Vinyl Club");
  fireEvent.changeText(
    screen.getByPlaceholderText(/^What should guests expect/),
    "Bring one record you love and one you regret.",
  );
};

test("a host publishes a party in four steps, and strangers don't see the address", async () => {
  const search = nominatim();
  await openApp("/event/new", "alexp");

  // Nothing filled in yet: the wizard stays where it is, and says why.
  next();
  expect(screen.getByText("Step 1 of 4: The party")).toBeOnTheScreen();
  expect(screen.getByText(/^Give your party a name/)).toBeOnTheScreen();

  basics();
  next();

  // Typing doesn't search. The button does.
  fireEvent.changeText(await screen.findByPlaceholderText("Dimitrakopoulou 88, Athens"), "Veikou 5");
  await act(() => jest.advanceTimersByTimeAsync(2000));
  expect(search).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText("Search this address"));
  fireEvent.press(await screen.findByText("Veikou 5"));
  next();
  expect(await screen.findByText("Step 3 of 4: Guests")).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText("20 people"));
  next();
  // The card as others will see it, with nothing else filled in.
  expect(await screen.findByLabelText(/^Nobody is on the list yet, 19 places/)).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Publish party"));

  expect((await screen.findAllByText("Invite people", {}, slow))[0]).toBeOnTheScreen();
  expect(screen.getByText("Tuesday Vinyl Club")).toBeOnTheScreen();
  expect(screen.getByText("Veikou 5")).toBeOnTheScreen();
  const party = currentPath();
  screen.unmount();

  await openApp(party, "maria.k");
  expect(await screen.findByText("Tuesday Vinyl Club")).toBeOnTheScreen();
  expect(screen.getByText("Ask for a spot")).toBeOnTheScreen();
  expect(screen.queryByText("Veikou 5")).toBeNull();
});

test("an address typed by hand isn't enough without a pin", async () => {
  await openApp("/event/new", "alexp");
  basics();
  next();
  fireEvent.press(await screen.findByText("Type it myself"));
  fireEvent.changeText(await screen.findByLabelText("Street address"), "Veikou 5, Koukaki");
  fireEvent.changeText(screen.getByLabelText("City"), "Athens");
  fireEvent.changeText(screen.getByPlaceholderText("Koukaki"), "Koukaki");
  expect(screen.getByText("Put the pin on the map where the party is")).toBeOnTheScreen();
  next();
  expect(screen.getByText("Step 2 of 4: When and where")).toBeOnTheScreen();
});

test("a draft survives closing the app, and back goes one step back", async () => {
  const listen = jest.spyOn(BackHandler, "addEventListener");
  const pressBack = () => act(() => void listen.mock.calls.at(-1)![1]());
  await openApp("/event/new", "alexp");
  basics();
  next();
  await screen.findByText("Step 2 of 4: When and where");
  await act(() => jest.advanceTimersByTimeAsync(1000));
  screen.unmount();

  await openApp("/event/new", "alexp");
  expect(await screen.findByText("Step 2 of 4: When and where")).toBeOnTheScreen();
  pressBack();
  expect(await screen.findByDisplayValue("Tuesday Vinyl Club")).toBeOnTheScreen();
  pressBack();
  expect(await screen.findByText("Keep this draft?")).toBeOnTheScreen();
});

test("a group that doesn't fit can't be let in, one that fits can", async () => {
  await openApp("/event/e_host_tight/requests", "alexp");
  expect(await screen.findByText("6 people won't fit: 3 places left.")).toBeOnTheScreen();
  expect(screen.getByText("Age not given")).toBeOnTheScreen();
  const [three, six] = screen.getAllByRole("button", { name: "Let in" });
  expect(six).toBeDisabled();
  fireEvent.press(three!);
  expect(await screen.findByText("Nikos Vlahos is in", {}, slow)).toBeOnTheScreen();
  expect(await screen.findByText(/^Full, all \d+ places are taken$/, {}, slow)).toBeOnTheScreen();
});

test("a guest who is removed loses the address and the chat", async () => {
  await openApp("/event/e_house_next/requests", "alexp");
  fireEvent.press(await screen.findByText(/^Coming \d+$/));
  fireEvent.press(await screen.findByLabelText("More for Zoe"));
  fireEvent.press(await screen.findByText("Remove from the party"));
  // Once more: the menu only asks.
  await screen.findByText("Take Zoe Manou off the list?", {}, slow);
  fireEvent.press(screen.getAllByText("Remove from the party").at(-1)!);
  expect(await screen.findByText("Zoe Manou is off the list", {}, slow)).toBeOnTheScreen();
  screen.unmount();

  await openApp("/event/e_house_next", "zoe.m");
  expect(await screen.findByText("This one's closed to you")).toBeOnTheScreen();
  expect(screen.getByText("The address is hidden")).toBeOnTheScreen();
});

test("changes are saved, and a failed save says so and keeps them", async () => {
  await openApp("/event/e_house_next/edit", "alexp");
  fireEvent.changeText(await screen.findByLabelText(/^Name of the party/), "Neon Nights, second try");
  jest.spyOn(console, "warn").mockImplementation(() => {});
  const save = jest.spyOn(getApi(), "updateEvent").mockRejectedValueOnce(new Error("boom"));
  fireEvent.press(screen.getByText("Save changes"));
  expect(await screen.findByText("Couldn't save", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText("boom")).toBeNull();
  expect(screen.getByDisplayValue("Neon Nights, second try")).toBeOnTheScreen();
  save.mockRestore();
});

test("strangers can't open the host's screens", async () => {
  await openApp("/event/e_house_next/requests", "zoe.m");
  expect(await screen.findByText("Host only")).toBeOnTheScreen();
  screen.unmount();
  await openApp("/event/e_house_next/edit", "zoe.m");
  expect(await screen.findByText("Host only")).toBeOnTheScreen();
});

test("moving a party tells the guests, and only what changed", async () => {
  await openApp("/event/e_house_next/edit", "alexp");
  fireEvent.press(await screen.findByText(copy.editParty.timeAndPlace));
  fireEvent.press(await screen.findByLabelText(/^Day/));
  fireEvent(screen.getByTestId("date-picker"), "change", { type: "set" }, new Date(Date.now() + 6 * 86_400_000));
  expect(await screen.findByText(/about the new time\.$/)).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Save changes"));
  expect(await screen.findByText("Your guests hear about the new time.", {}, slow)).toBeOnTheScreen();
  screen.unmount();

  // Zoe is on the list.
  await openApp("/notifications", "zoe.m");
  expect(await screen.findByText("New time")).toBeOnTheScreen();
  expect(screen.queryByText("New address")).toBeNull();
});

test("a party that is under way can still be changed, or called off", async () => {
  await openApp("/event/e_host_live", "alexp");
  fireEvent.press(await screen.findByText("Edit the party"));
  fireEvent.press(await screen.findByText("Call off the party"));
  // The dialog asks once more.
  await screen.findByText("Keep the party on");
  fireEvent.press(screen.getAllByText("Call off the party").at(-1)!);
  expect(await screen.findByText("Called off", {}, slow)).toBeOnTheScreen();
  // Back on the party, not on "This one's closed".
  await waitFor(() => expect(currentPath()).toBe("/event/e_host_live"), slow);
  expect(screen.queryByText("This one's closed")).toBeNull();
});

test.each(["notes", "neighbours", "invites"])("somebody else's %s page says it is for the host, and nothing about who asked", async (page) => {
  await openApp(`/event/e_rooftop_live/${page}`, "alexp");
  expect(await screen.findByText("Host only")).toBeOnTheScreen();
  expect(screen.queryByText(/who asked/)).toBeNull();
});
