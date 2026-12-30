const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");

// Where text ends up on the screen, or is read out.
const SPOKEN =
  "/^(title|label|subtitle|placeholder|message|hint|note|accessibilityLabel|accessibilityHint|confirmTitle|closeTitle|actionTitle)$/";
const inCopy = (selector) => ({
  selector,
  message: "Words belong in src/copy/en.ts, so the app can be translated.",
});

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
  {
    files: ["app/**/*.{ts,tsx}", "src/**/*.{ts,tsx}"],
    ignores: ["src/copy/**", "src/dev/**", "app/gallery.tsx", "src/services/api/seed/**", "src/services/api/demoApi.ts", "src/services/api/demoFeatures.ts", "src/services/api/demoPings.ts", "src/services/firebase/converters.ts", "src/components/ui/AppText.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        inCopy("JSXText[value=/[a-zA-Z]{2}/]"),
        inCopy(`JSXAttribute[name.name=${SPOKEN}] > Literal[value=/[a-zA-Z]{2}/]`),
        inCopy(`JSXAttribute[name.name=${SPOKEN}] > JSXExpressionContainer > ConditionalExpression > Literal[value=/[a-zA-Z]{2}/]`),
        inCopy(`JSXAttribute[name.name=${SPOKEN}] > JSXExpressionContainer > TemplateLiteral > TemplateElement[value.raw=/[a-zA-Z]{2}/]`),
        inCopy(`Property[key.name=${SPOKEN}] > Literal[value=/^[A-Z][a-z]|[a-z] [a-z]/]`),
        inCopy("NewExpression[callee.name='AppError'] > Literal:first-child[value=/ /]"),
      ],
    },
  },
]);
