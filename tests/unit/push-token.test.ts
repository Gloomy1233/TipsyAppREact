/** Google's first answer to a new phone is often a no. It must be asked again, and its reason must be seen. */
import { readToken, refusalOf } from "@/services/notifications";
import { settle } from "../app";

const mockAsk = jest.fn<Promise<string>, []>();
// Tests count as Expo Go, which has no address at all.
jest.mock("expo", () => ({ ...jest.requireActual<object>("expo"), isRunningInExpoGo: () => false }));
jest.mock("expo-notifications/build/PushTokenManager", () => ({
  __esModule: true,
  default: { getDevicePushTokenAsync: () => mockAsk() },
}));
jest.mock("expo-notifications/build/getExpoPushTokenAsync", () => ({
  __esModule: true,
  default: async (o: { devicePushToken: { data: string } }) => ({ data: `expo:${o.devicePushToken.data}` }),
}));

const refusal = Object.assign(new Error("Fetching the token failed: java.io.IOException: SERVICE_NOT_AVAILABLE"), {
  code: "E_REGISTRATION_FAILED",
});

beforeEach(() => {
  jest.useFakeTimers();
  mockAsk.mockReset();
});

test("one refusal is not the end", async () => {
  mockAsk.mockRejectedValueOnce(refusal).mockResolvedValue("abc");
  expect(await settle(readToken())).toBe("expo:abc");
  expect(mockAsk).toHaveBeenCalledTimes(2);
});

test("after giving up, the next try really asks the phone again", async () => {
  mockAsk.mockRejectedValue(refusal);
  const failed = await settle(readToken().catch((e: unknown) => e));
  expect(refusalOf(failed)).toBe("SERVICE_NOT_AVAILABLE");
  expect(mockAsk).toHaveBeenCalledTimes(3);
  mockAsk.mockResolvedValue("abc");
  expect(await settle(readToken())).toBe("expo:abc");
});

test("without a reason from Google, the error's own code is shown", () => {
  expect(refusalOf({ code: "E_REGISTRATION_FAILED", message: "Fetching the token failed: unknown" })).toBe("E_REGISTRATION_FAILED");
  expect(refusalOf({ code: "offline", message: "No signal" })).toBe("offline");
  expect(refusalOf(null)).toBe("unknown");
});
