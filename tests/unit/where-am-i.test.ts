import * as Location from "expo-location";
import { useLocationStore } from "@/store/locationStore";

jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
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
