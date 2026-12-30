const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");

module.exports = defineConfig([
  {
    ignores: [
      "**/node_modules/**",
      ".expo/**",
      "dist/**",
      "firebase/functions/lib/**",
      "docs/**",
      "expo-env.d.ts",
    ],
  },
  ...expo,
  {
    files: ["*.config.js", "scripts/**", "jest/**"],
    languageOptions: {
      globals: { __dirname: "readonly", Buffer: "readonly", process: "readonly", jest: "readonly" },
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    rules: { "@typescript-eslint/no-explicit-any": "error" },
  },
  {
    // Screens, components and hooks talk to the backend through TipsyApi only.
    files: ["app/**", "src/**"],
    ignores: ["src/services/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["firebase", "firebase/*", "**/services/firebase/*", "**/firebaseApi"],
              message: "Use getApi() from @/services/api.",
            },
          ],
        },
      ],
    },
  },
]);
