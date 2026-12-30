import { act, fireEvent, screen } from "expo-router/testing-library";
import { freshPhone, openApp } from "../app";

beforeEach(freshPhone);

test("a message is sent, answered, and waiting for the other person", async () => {
  await openApp("/chat/c_dm_petros", "alexp");
  const box = screen.getByPlaceholderText("Message…");
  fireEvent.changeText(box, "Still on for tonight?");
  fireEvent.press(screen.getByLabelText("Send"));
  expect(await screen.findByText("Still on for tonight?")).toBeOnTheScreen();
  expect(box).toHaveDisplayValue("");

  // In the demo city, people write back.
  expect(await screen.findByText("Petros Georgiou is typing…", {}, { timeout: 5000 })).toBeOnTheScreen();
  await act(() => jest.advanceTimersByTimeAsync(5000));
  expect(screen.queryByText("Petros Georgiou is typing…")).toBeNull();
  screen.unmount();

  await openApp("/chats", "alexp");
  expect(await screen.findByText("Petros Georgiou")).toBeOnTheScreen();
});

test("an empty message can't be sent", async () => {
  await openApp("/chat/c_dm_petros", "alexp");
  fireEvent.changeText(screen.getByPlaceholderText("Message…"), "   ");
  expect(screen.getByLabelText("Send")).toBeDisabled();
});
