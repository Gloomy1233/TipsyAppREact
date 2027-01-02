import { renderHook } from "@testing-library/react-native";
import * as KeepAwake from "expo-keep-awake";
import { copy } from "@/copy";
import { useAwake } from "@/hooks/useAwake";
import { fromNow } from "@/utils/datetime";
import { factLine } from "@/utils/format";

jest.mock("expo-keep-awake", () => ({ activateKeepAwakeAsync: jest.fn(), deactivateKeepAwake: jest.fn() }));
const on = jest.mocked(KeepAwake.activateKeepAwakeAsync);
const off = jest.mocked(KeepAwake.deactivateKeepAwake);
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("what just happened is in the past, also when the server's clock runs ahead", () => {
  expect(fromNow(Date.now() + 4000)).toBe("a few seconds ago");
  expect(fromNow(Date.now() - 2 * 3600_000)).toBe("2 hours ago");
});

test("one friend, two friends", () => {
  expect(copy.friends.friends(1)).toBe("1 friend");
  expect(copy.friends.friends(2)).toBe("2 friends");
});

describe("keeping the screen on", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    off.mockResolvedValue();
  });

  test("goes off again with the page", async () => {
    on.mockResolvedValue();
    const page = renderHook(() => useAwake());
    await settle();
    page.unmount();
    await settle();
    expect(off).toHaveBeenCalledWith(on.mock.calls[0]![0]);
  });

  test("a browser that refuses is only reported", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation();
    on.mockRejectedValue(new Error("Wake Lock permission request denied"));
    const page = renderHook(() => useAwake());
    await settle();
    page.unmount();
    await settle();
    expect(warn).toHaveBeenCalledWith("[tipsy] keeping the screen on:", expect.any(Error));
    expect(off).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

test("facts in one line start with one capital", () => {
  expect(factLine(["Host", "You", null, "Brings 2", "In since 21:27"])).toBe("Host, you, brings 2, in since 21:27");
  expect(factLine([null, "In since 21:27"])).toBe("In since 21:27");
  expect(factLine([null])).toBe("");
});

test("nothing is counted or named before it is there", () => {
  const { home, door } = copy;
  expect([home.evening(), home.morning(), home.stillUp()]).toEqual(["It starts now", "Slow start. Big night?", "What's still on?"]);
  expect(home.evening("Alex")).toBe("It starts now, Alex");
  expect([door.waiting(null), door.in(null), door.waiting(0)]).toEqual(["Asking", "Coming", "Asking 0"]);
});
