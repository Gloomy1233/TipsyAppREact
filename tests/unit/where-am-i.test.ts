import * as Location from "expo-location";
import { useLocationStore } from "@/store/locationStore";

jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3, High: 4 },
  requestForegroundPermissionsAsync: async () => ({ status: "granted" }),
  getLastKnownPositionAsync: async () => null,
  getCurrentPositionAsync: jest.fn(),
}));

const phoneSays = (accuracy: number | null) =>
  jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({
    coords: { latitude: 37.9, longitude: 23.7, accuracy },
  } as Location.LocationObject);

test("only a close position is good enough for the pin on a door", async () => {
  const found = async (accuracy: number | null) => {
    phoneSays(accuracy);
    expect(await useLocationStore.getState().request()).toBe(true);
    expect(useLocationStore.getState().coords.latitude).toBe(37.9);
    return useLocationStore.getState().atTheDoor;
  };
  expect(await found(12)).toBe(true);
  // What Android gives to an app that may only know the neighbourhood.
  expect(await found(2000)).toBe(false);
  expect(await found(null)).toBe(false);
});

test("asks the satellites when the quick way knows nothing", async () => {
  const ask = jest.mocked(Location.getCurrentPositionAsync).mockReset();
  ask.mockRejectedValueOnce(new Error("no fix"));
  phoneSays(2000);
  expect(await useLocationStore.getState().request()).toBe(true);
  expect(ask.mock.calls.map(([options]) => options?.accuracy)).toEqual([3, 4]);
});

test("does not wait for the quick way forever", async () => {
  jest.useFakeTimers();
  const ask = jest.mocked(Location.getCurrentPositionAsync).mockReset();
  ask.mockReturnValueOnce(new Promise(() => {}));
  phoneSays(2000);
  const answer = useLocationStore.getState().request();
  await jest.advanceTimersByTimeAsync(8_000);
  expect(await answer).toBe(true);
  jest.useRealTimers();
});
