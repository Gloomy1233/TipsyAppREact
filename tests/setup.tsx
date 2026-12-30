jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// Expo Router swaps Reanimated for its stand-in, which doesn't know this one.
// Reduced motion also means that nothing in a test waits for a movement.
jest.mock("react-native-reanimated/mock", () => ({
  ...jest.requireActual("react-native-reanimated/mock"),
  useReducedMotion: () => true,
}));

// Maps are a web page in a WebView: nothing to render here.
jest.mock("react-native-webview", () => ({ WebView: () => null }));

// The system's own date dialog. A test picks with `fireEvent(picker, "change", { type: "set" }, date)`.
jest.mock("@react-native-community/datetimepicker", () => {
  const { createElement } = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  return { __esModule: true, default: (props: object) => createElement(View, { testID: "date-picker", ...props }) };
});

// Location not asked yet, and refused when asked: the app shows Athens.
jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: async () => ({ status: "undetermined" }),
  requestForegroundPermissionsAsync: async () => ({ status: "denied" }),
}));

// Always online. Tests about losing the connection set it themselves.
jest.mock("@react-native-community/netinfo", () =>
  jest.requireActual("@react-native-community/netinfo/jest/netinfo-mock"),
);

jest.mock("expo-crypto", () => ({
  getRandomValues: (bytes: Uint32Array) => bytes.map((_, i) => (bytes[i] = Math.random() * 2 ** 32)),
}));

// The phone's own bar at the bottom.
jest.mock("expo-navigation-bar", () => ({ setStyle: jest.fn() }));

// A video that is always ready, eight seconds long, and shows nothing.
jest.mock("expo-video", () => {
  const { useState } = jest.requireActual("react");
  const createVideoPlayer = () => ({
    status: "readyToPlay",
    duration: 8,
    muted: true,
    loop: true,
    play: jest.fn(),
    pause: jest.fn(),
    release: jest.fn(),
    addListener: () => ({ remove: () => {} }),
    removeListener: () => {},
  });
  return { VideoView: () => null, createVideoPlayer, useVideoPlayer: () => useState(createVideoPlayer)[0] };
});

// Photos stay as they are.
jest.mock("expo-image-manipulator", () => ({}));

// No test may depend on a server.
global.fetch = jest.fn(async () => {
  throw new Error("offline in tests");
}) as typeof fetch;

// Pings: one fake phone, which tests can look at (`phone` in `tests/phone.ts`).
jest.mock("expo-notifications/build/NotificationPermissions", () => jest.requireActual("./phone").modules.permissions);
jest.mock("expo-notifications/build/NotificationsEmitter", () => jest.requireActual("./phone").modules.emitter);
jest.mock("expo-notifications/build/NotificationsHandler", () => jest.requireActual("./phone").modules.handler);
jest.mock("expo-notifications/build/scheduleNotificationAsync", () => jest.requireActual("./phone").modules.schedule);
jest.mock("expo-notifications/build/cancelScheduledNotificationAsync", () => jest.requireActual("./phone").modules.cancel);
jest.mock("expo-notifications/build/cancelAllScheduledNotificationsAsync", () => jest.requireActual("./phone").modules.cancelAll);
jest.mock("expo-notifications/build/getAllScheduledNotificationsAsync", () => jest.requireActual("./phone").modules.list);
jest.mock("expo-notifications/build/dismissAllNotificationsAsync", () => async () => {});
jest.mock("expo-notifications/build/setNotificationChannelAsync", () => async () => null);
