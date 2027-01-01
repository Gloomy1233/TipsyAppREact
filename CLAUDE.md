# Tipsy

A social app for private and public parties. Hosts create events; guests find them nearby, request a spot, get the hidden address once approved, and use group chat, stories, polls and a media wall on the night. Built with Expo SDK 54, React Native 0.81 (New Architecture), React 19, TypeScript, Expo Router, NativeWind 4 and Firebase.

@docs/renewal/RULES.md

## Commands

| Command | Notes |
|---|---|
| `npm run setup` | Install everything: app, Cloud Functions, rules tests. The app alone: `npm ci --legacy-peer-deps` |
| `npm run check` | **Run before every commit.** Types, lint, tests, demo city and security rules at once, about a minute. GitHub runs it on every push |
| `npx jest tests/flows/join` | One test file. `npm test` runs all |
| `npm run test:rules` | Firestore and Storage rules on local emulators. Needs Java 11 or newer |
| `npx expo start --offline` | Dev server. Runs in Expo Go for SDK 54; no development build needed. Without `--offline` it needs an Expo login to sign the manifest, and fails in non-interactive shells |
| `npm run typecheck`, `npm run lint` | The app and its tests |
| `npm run demo:check` | Checks the demo city: references, counters, and that every state exists |
| `npx expo-doctor` | Dependency and config health |
| `npm run release:build`, `npm run release:check` | A release build for Android on this machine, and a look inside it. Store texts and form answers: `docs/release/` |
| `npm run functions:build` | Compile Cloud Functions |
| `npm run emulators` | Local Firebase, filled with the demo city. Never reaches the live project |
| `npm run emulators:check` | The live backend code against local Firebase. After changing `firebase*.ts`, rules or functions |

- What the tests cover and how to write one: `docs/renewal/APP.md`, "Checks".
- Never run `npm run deploy:*`: it changes the live Firebase project.

## Backend: demo or live

`src/services/firebase/config.ts` has the live Firebase project hardcoded, so an empty `.env` does **not** give the demo backend, whatever the README says. For local work, start with `EXPO_PUBLIC_USE_DEMO=1`:

```powershell
$env:EXPO_PUBLIC_USE_DEMO = "1"; npx expo start --offline
```

To run the live code against local Firebase emulators, set `EXPO_PUBLIC_EMULATOR_HOST` (`docs/renewal/APP.md`, "Checks"). Collections, who may read them and how long they are kept: `docs/renewal/DATA.md`.

On the emulator: `adb reverse tcp:8081 tcp:8081`, then `adb shell am start -a android.intent.action.VIEW -d exp://127.0.0.1:8081 host.exp.exponent`. The first bundle takes 1 to 2 minutes.

## Layout

- `app/`: Expo Router routes. `(auth)`, `(tabs)`, `event/`, `chat/`, `story/`, `media/`, `user/`
- The same code runs in a browser: `.web.ts(x)` files, `src/components/shell/`, and `useFrame()` instead of `useWindowDimensions`. Read `docs/renewal/WEB.md` before changing a layout
- `src/components/ui/`: design system. Feature components are in `src/components/<feature>/`
- `src/services/errors.ts`: the one place errors are reported. `src/services/firebase/converters.ts`: checks and types every document read
- `src/services/api/`: the `TipsyApi` contract (`types.ts`), `demoApi`, `firebaseApi`, and `seed/`, the demo city. Which case is where: `docs/renewal/DEMO.md`
- `src/store/`: zustand. `src/hooks/`: React Query and listeners. `src/theme/`: tokens. `src/types/models.ts`: domain models
- `firebase/`: Firestore and Storage rules, indexes, Cloud Functions (Node 22), rules tests in `tests/`
- `tests/`: `flows/` drives the real screens on the demo backend, `unit/` the logic

## Conventions (full list in `.cursor/rules/tipsy.mdc`)

- Screens hold no business logic. All backend access goes through `TipsyApi`; never import `firebase/*` outside `src/services/`. Add every API method to both `demoApi` and `firebaseApi`.
- The exact event address goes only in `events/{id}/private/location`, never in the public event document.
- Counters (`counts.*`, `unread.*`, `stats.*`) are written only by Cloud Functions, and the rules must block clients.
- New queries need an index and new collections need rules.
- Read Firestore documents only through `converters.ts`, which also turns timestamps into epoch ms. A new field goes in the model there too.
- Never swallow an error: handle it, or pass it to `reportError(error, where)`.
- Zustand is for session and device state. Server data uses React Query or `useSubscription`.
- Use `src/components/ui`, `AppText` variants and semantic tokens (`bg-app`, `text-ink`, ...). No hex colors in screens.
- Lists over 10 items use FlashList, images use `expo-image`. Every list has loading, empty and error states.
- Strict TypeScript, no unexplained `any`. Import `src` through `@/*`.
- User-facing text has a warm nightlife tone.

## Finding code

Use the `codegraph_explore` MCP tool, or `codegraph explore "<question>"` in a shell, before grep or reading files. If `.codegraph/` is missing, run `codegraph init`. If the command is missing, run `npm i -g @colbymchenry/codegraph`, then `codegraph telemetry off`.
