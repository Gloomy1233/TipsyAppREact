import React from "react";
import { Text } from "react-native";
import { Stack, router, type Href } from "expo-router";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppErrorScreen, screenBoundary } from "@/components/ErrorBoundary";
import { ThemeProvider } from "@/theme/ThemeProvider";

const Layout = () => (
  <SafeAreaProvider>
    <ThemeProvider>
      <Stack screenLayout={screenBoundary} />
    </ThemeProvider>
  </SafeAreaProvider>
);

let broken = true;
const Broken = () => {
  if (broken) throw new Error("bad data");
  return <Text>Party details</Text>;
};

beforeEach(() => {
  broken = true;
  jest.spyOn(console, "error").mockImplementation(() => {});
});

const report = () => jest.spyOn(console, "warn").mockImplementation(() => {});

test("a broken screen says so, is reported, and leaves the rest of the app alone", () => {
  const warn = report();
  renderRouter({ _layout: Layout, index: () => <Text>Home list</Text>, party: Broken });
  act(() => router.push("/party" as Href));
  expect(screen.getByText("Well, that killed the vibe")).toBeOnTheScreen();
  expect(warn).toHaveBeenCalledWith("[tipsy] screen party:", expect.any(Error));

  fireEvent.press(screen.getByText("Go back"));
  expect(screen.getByText("Home list")).toBeOnTheScreen();
});

test("Try again opens the screen once the cause is gone", () => {
  report();
  renderRouter({ _layout: Layout, index: Broken });
  broken = false;
  fireEvent.press(screen.getByText("Try again"));
  expect(screen.getByText("Party details")).toBeOnTheScreen();
});

test("a crash in the app's own frame shows the last-resort screen", () => {
  const warn = report();
  const BrokenLayout = () => {
    if (broken) throw new Error("no fonts");
    return <Stack />;
  };
  renderRouter({
    _layout: { default: BrokenLayout, ErrorBoundary: AppErrorScreen } as never,
    index: () => <Text>Home list</Text>,
  });
  expect(warn).toHaveBeenCalledWith("[tipsy] app crashed:", expect.any(Error));
  broken = false;
  fireEvent.press(screen.getByText("Try again"));
  expect(screen.getByText("Home list")).toBeOnTheScreen();
});
