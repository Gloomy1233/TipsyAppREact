import { act, fireEvent, screen } from "expo-router/testing-library";
import * as ImagePicker from "expo-image-picker";
import { currentPath, freshPhone, openApp } from "../app";

jest.mock("@/services/videoStill", () => ({ videoStill: async () => "file:///still.jpg" }));

beforeEach(freshPhone);
afterEach(() => jest.restoreAllMocks());

const slow = { timeout: 5000 };
const gallery = (asset: Partial<ImagePicker.ImagePickerAsset>) =>
  jest.spyOn(ImagePicker, "launchImageLibraryAsync").mockResolvedValue({
    canceled: false,
    assets: [{ uri: "file:///clip.mp4", type: "video", width: 1080, height: 1920, ...asset }],
  });

test("a host brings a past party back, and last time's guests hear about it", async () => {
  await openApp("/event/e_house_past", "alexp");
  fireEvent.press(await screen.findByText("Host it again"));
  // Everything is filled in, on a day that is still to come.
  expect(await screen.findByDisplayValue("Apartment 4B: Housewarming")).toBeOnTheScreen();
  expect(screen.getByText("Show last time's album")).toBeOnTheScreen();
  for (let i = 0; i < 3; i++) fireEvent.press(screen.getByText("Continue"));
  fireEvent.press(await screen.findByText("Publish party"));

  expect(await screen.findByText("Last time", {}, slow)).toBeOnTheScreen();
  expect(screen.getAllByText("Invite people")[0]).toBeOnTheScreen();
  expect(screen.getByLabelText("Album of Apartment 4B: Housewarming")).toBeOnTheScreen();
  const party = currentPath();
  screen.unmount();

  await openApp("/notifications", "maria.k");
  expect(await screen.findByText("Alex is hosting again")).toBeOnTheScreen();
  screen.unmount();
  // Zoe wasn't there and isn't on the list: she hears that there is an album, no more.
  await openApp(party, "zoe.m");
  expect(await screen.findByText(/^Get on the list and its photos/)).toBeOnTheScreen();
  expect(screen.queryByLabelText("Album of Apartment 4B: Housewarming")).toBeNull();
});

test("the album of last time is for looking, not for joining in", async () => {
  await openApp("/event/e_again_in", "alexp");
  fireEvent.press(await screen.findByLabelText("Album of Moonlight Swim"));
  expect(await screen.findByText(/^From last time\. The host opened it/)).toBeOnTheScreen();
  expect(screen.queryByText("Add a photo or video")).toBeNull();
  screen.unmount();
  await openApp("/media/md_swim_0?eventId=e_past_missed", "alexp");
  expect(await screen.findByText("Likes and comments are for people who were there.")).toBeOnTheScreen();
  expect(screen.queryByLabelText("Your comment")).toBeNull();
});

test("nobody else gets into it, or hosts somebody else's party again", async () => {
  await openApp("/event/e_past_missed/album?via=e_again_new", "alexp");
  expect(await screen.findByText("Guests only")).toBeOnTheScreen();
  screen.unmount();
  await openApp("/event/new?from=e_past_in", "alexp");
  expect(await screen.findByText("Not this one")).toBeOnTheScreen();
});

test("a party's video can be stopped and heard, and a long one is refused", async () => {
  await openApp("/event/e_open_air", "alexp");
  // Reduced motion, as in every test: it waits to be asked.
  fireEvent.press(await screen.findByLabelText("Play the video"));
  fireEvent.press(await screen.findByLabelText("Sound on"));
  expect(screen.getByLabelText("Pause the video")).toBeOnTheScreen();
  expect(screen.getByLabelText("Sound off")).toBeOnTheScreen();
  screen.unmount();

  await openApp("/event/new", "alexp");
  gallery({ duration: 45_000 });
  fireEvent.press(await screen.findByText("Short video"));
  expect(await screen.findByText(/^That one is 45 seconds long/)).toBeOnTheScreen();
  gallery({ duration: 12_000 });
  await act(() => jest.advanceTimersByTimeAsync(500));
  fireEvent.press(screen.getByText("Short video"));
  expect(await screen.findByText("Change video")).toBeOnTheScreen();
  expect(screen.getByText(/^Cards show a still from your video/)).toBeOnTheScreen();
});
