# Tipsy

A social app for private and public parties. Hosts create events; guests find them nearby, request a spot, get the hidden address once approved, and use group chat, stories, polls and a media wall on the night. Built with Expo SDK 54, React Native 0.81 (New Architecture), React 19, TypeScript, Expo Router, NativeWind 4 and Firebase.

@docs/renewal/RULES.md

## Commands

| Command | Notes |
|---|---|
| `npm ci --legacy-peer-deps` | Install. Needs the flag |
| `npx expo start --offline` | Dev server. Runs in Expo Go for SDK 54; no development build needed. Without `--offline` it needs an Expo login to sign the manifest, and fails in non-interactive shells |
| `npm run typecheck` | App only, excludes `firebase/functions` |
| `npm run demo:check` | Checks the demo city: references, counters, and that every state exists |
| `npx expo-doctor` | Dependency and config health |
| `npm --prefix firebase/functions ci` then `npm run functions:build` | Compile Cloud Functions |

- Known failures of these commands are in `docs/renewal/PROGRESS.md`, step 01.
- There are no tests, and ESLint is not set up. `npm run lint` installs ESLint and edits `package.json`, so don't run it until step 05 adds a config.
- Never run `npm run deploy:*`: it changes the live Firebase project.

## Backend: demo or live

`src/services/firebase/config.ts` has the live Firebase project hardcoded, so an empty `.env` does **not** give the demo backend, whatever the README says. For local work, start with `EXPO_PUBLIC_USE_DEMO=1`:

```powershell
$env:EXPO_PUBLIC_USE_DEMO = "1"; npx expo start --offline
```

On the emulator: `adb reverse tcp:8081 tcp:8081`, then `adb shell am start -a android.intent.action.VIEW -d exp://127.0.0.1:8081 host.exp.exponent`. The first bundle takes 1 to 2 minutes.

## Layout

- `app/`: Expo Router routes. `(auth)`, `(tabs)`, `event/`, `chat/`, `story/`, `media/`, `user/`
- `src/components/ui/`: design system. Feature components are in `src/components/<feature>/`
- `src/services/api/`: the `TipsyApi` contract (`types.ts`), `demoApi`, `firebaseApi`, and `seed/`, the demo city. Which case is where: `docs/renewal/DEMO.md`
- `src/store/`: zustand. `src/hooks/`: React Query and listeners. `src/theme/`: tokens. `src/types/models.ts`: domain models
- `firebase/`: Firestore and Storage rules, indexes, Cloud Functions (Node 20)

## Conventions (full list in `.cursor/rules/tipsy.mdc`)

- Screens hold no business logic. All backend access goes through `TipsyApi`; never import `firebase/*` outside `src/services/`. Add every API method to both `demoApi` and `firebaseApi`.
- The exact event address goes only in `events/{id}/private/location`, never in the public event document.
- Counters (`counts.*`, `unread.*`, `stats.*`) are written only by Cloud Functions, and the rules must block clients.
- New queries need an index and new collections need rules.
- Convert Firestore timestamps to epoch ms inside the service layer.
- Zustand is for session and device state. Server data uses React Query or `useSubscription`.
- Use `src/components/ui`, `AppText` variants and semantic tokens (`bg-app`, `text-ink`, ...). No hex colors in screens.
- Lists over 10 items use FlashList, images use `expo-image`. Every list has loading, empty and error states.
- Strict TypeScript, no unexplained `any`. Import `src` through `@/*`.
- User-facing text has a warm nightlife tone.

## Finding code

Use the `codegraph_explore` MCP tool, or `codegraph explore "<question>"` in a shell, before grep or reading files. If `.codegraph/` is missing, run `codegraph init`. If the command is missing, run `npm i -g @colbymchenry/codegraph`, then `codegraph telemetry off`.
