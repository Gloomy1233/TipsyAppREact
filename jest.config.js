// Tests never touch Firebase. Set before Babel inlines EXPO_PUBLIC_ values.
process.env.EXPO_PUBLIC_USE_DEMO = "1";
process.env.TZ = "Europe/Athens";

module.exports = {
  preset: "jest-expo/android",
  setupFilesAfterEnv: ["<rootDir>/tests/setup.tsx"],
  // The first test in a file also loads every screen.
  testTimeout: 60_000,
  testMatch: ["<rootDir>/tests/**/*.test.{ts,tsx}"],
  moduleNameMapper: {
    "\\.css$": "<rootDir>/tests/empty.js",
    "^lucide-react-native$": "<rootDir>/tests/icons.js",
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  // Firebase ships one small .mjs file that Jest can't load as is.
  transform: { "\\.mjs$": "babel-jest" },
  transformIgnorePatterns: [
    "/node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|nativewind|react-native-css-interop|lucide-react-native|@shopify/flash-list|firebase|@firebase)[/@-]?)",
    "/node_modules/react-native-reanimated/plugin/",
  ],
};
