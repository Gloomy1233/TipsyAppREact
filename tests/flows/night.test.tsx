import { fireEvent, screen } from "expo-router/testing-library";
import * as ImagePicker from "expo-image-picker";
import { getApi } from "@/services/api";
import { freshPhone, openApp } from "../app";

beforeEach(freshPhone);

const slow = { timeout: 5000 };

test("on the night a guest reads announcements and votes once", async () => {
  await openApp("/event/e_rooftop_live/live", "alexp");
  expect(screen.getByText(/^Elevator code 2580/)).toBeOnTheScreen();

  expect(screen.getByText("34 votes. Tap to vote")).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Greek hour 🇬🇷"));
  expect(await screen.findByText("35 votes. Tap another to change yours")).toBeOnTheScreen();
  // Changing your mind moves the vote, it doesn't add one.
  fireEvent.press(screen.getByText("Switch to house 🏠"));
  expect(await screen.findByText("35 votes. Tap another to change yours")).toBeOnTheScreen();
});

test("a poll that is closed shows how it ended and takes no more votes", async () => {
  await openApp("/event/e_rooftop_live/live", "alexp");
  const vote = jest.spyOn(getApi(), "votePoll");
  expect(await screen.findByText(/This one is closed$/)).toBeOnTheScreen();
  const answers = screen.getAllByRole("radio", { disabled: true });
  expect(answers.length).toBeGreaterThan(1);
  answers.forEach((answer) => fireEvent.press(answer));
  expect(vote).not.toHaveBeenCalled();
});

test("the host posts an announcement and guests are told", async () => {
  await openApp("/event/e_rooftop_live/live", "maria.k");
  fireEvent.press(screen.getByText("Tell everyone"));
  fireEvent.changeText(
    await screen.findByPlaceholderText(/^The rooftop bar/),
    "Pizza is here, second floor",
  );
  fireEvent.press(screen.getByText("Send to everyone"));
  expect(await screen.findByText("Pizza is here, second floor", {}, slow)).toBeOnTheScreen();
  screen.unmount();

  await openApp("/notifications", "alexp");
  expect(await screen.findByText("Pizza is here, second floor")).toBeOnTheScreen();
});

test("checking in shows you as here", async () => {
  await openApp("/event/e_door_live/live", "alexp");
  fireEvent.press(await screen.findByText("Check in", {}, slow));
  expect(await screen.findByText("You're in 🥂", {}, slow)).toBeOnTheScreen();
  expect(screen.queryByText("Check in")).toBeNull();
});

test("live mode is closed to outsiders and before the party starts", async () => {
  await openApp("/event/e_live_full/live", "alexp");
  expect(await screen.findByText("Guests only")).toBeOnTheScreen();
  screen.unmount();
  await openApp("/event/e_soon_in/live", "alexp");
  expect(await screen.findByText("Not yet")).toBeOnTheScreen();
});

test("a photo that doesn't arrive can be sent again", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(ImagePicker, "launchImageLibraryAsync").mockResolvedValue({
    canceled: false,
    assets: [{ uri: "file:///a.jpg", width: 900, height: 600, type: "image" }],
  });
  await openApp("/event/e_rooftop_live/live", "alexp");
  const upload = jest.spyOn(getApi(), "uploadMedia").mockRejectedValueOnce(new Error("boom"));
  fireEvent.press(await screen.findByRole("button", { name: "Add from your gallery" }));
  expect(await screen.findByText("That didn't work. Give it another try.", {}, slow)).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText("Try this upload again"));
  expect(await screen.findByText("Added to the wall 📸", {}, slow)).toBeOnTheScreen();
  expect(upload).toHaveBeenCalledTimes(2);
  jest.restoreAllMocks();
});
