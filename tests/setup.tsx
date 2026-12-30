jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// Maps are a web page in a WebView: nothing to render here.
jest.mock("react-native-webview", () => ({ WebView: () => null }));

// The system's own date dialog.
jest.mock("@react-native-community/datetimepicker", () => ({ __esModule: true, default: () => null }));

// Location refused, so the app uses its Athens default.
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: async () => ({ status: "denied" }),
}));

// No test may depend on a server.
global.fetch = jest.fn(async () => {
  throw new Error("offline in tests");
}) as typeof fetch;
