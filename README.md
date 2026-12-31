# Tipsy

An app for house parties. Hosts publish a party without its address. Guests find it nearby, say who they are and ask for a spot. When the host lets them in, the address opens, and on the night everyone shares a chat, stories, polls and a photo wall.

| | | |
|---|---|---|
| ![Welcome](docs/renewal/after/welcome.jpg) | ![Home](docs/renewal/after/home.jpg) | ![A party](docs/renewal/after/event-details.jpg) |

Android first. The code also covers iPhone, which was never built or tried.

**Before you publish anything, follow [`docs/renewal/NEEDS-YOU.md`](docs/renewal/NEEDS-YOU.md) from top to bottom.** The live backend still runs old rules with known holes until you deploy.

## Start

You need Node 20.19 or newer (20.11 still works with this version of Expo). The rules tests also need Java 11 or newer.

```bash
npm run setup
```

The demo city, a made-up Athens that lives on the phone alone. In PowerShell:

```powershell
$env:EXPO_PUBLIC_USE_DEMO = "1"; npx expo start --offline
```

Then open it in Expo Go for SDK 54 and tap "Look around first". Every state of the app is in there: [`docs/renewal/DEMO.md`](docs/renewal/DEMO.md).

> Without `EXPO_PUBLIC_USE_DEMO=1` the app talks to the **live** Firebase project in `src/services/firebase/config.ts`.

## Commands

| Command | What it does |
|---|---|
| `npm run setup` | Installs the app, Cloud Functions and rules tests |
| `npm run check` | Types, lint, tests, demo city and security rules together. Run it before every commit; GitHub runs it on every push |
| `npm test`, `npm run typecheck`, `npm run lint`, `npm run demo:check`, `npm run test:rules` | One part of it |
| `npm run emulators`, `npm run emulators:check` | The live backend on this computer, filled with the demo city |
| `npm run release:build` | A release build for Android, to try. `-- --aab` for the store's format. Needs Android Studio |
| `npm run release:check` | Looks into a build for test settings, development code, keys and permissions that don't belong there |
| `npm run web:check` | What is still to fill in on the web pages |
| `npm run icons`, `npm run brand` | Draws the icons in the app; the app icon, splash screen and store graphics |
| `npm run deploy:functions`, `npm run deploy:rules` | **Change the live project.** Only as in `NEEDS-YOU.md` |

## How it is built

Expo SDK 54, React Native 0.81, React 19, TypeScript, Expo Router, NativeWind and Firebase (Auth, Firestore, Storage, Cloud Functions).

```
app/            Screens, one file per route. No business logic
src/
  components/   ui/ is the design system, the rest by feature
  services/     api/ is the one way to the backend, demo and Firebase side by side
  hooks/ store/ Server data and listeners; session and phone state
  copy/en.ts    Every word people read
  theme/        Colors, movement, the two looks
firebase/       Security rules, indexes, Cloud Functions, their tests
web/            Public pages: privacy, terms, deleting an account, child safety, the neighbour's page
tests/          flows/ drives the real screens, unit/ the logic
scripts/        Checks, builds and drawings
plugins/        Changes to the native Android project, which is generated and not kept
docs/release/   Store texts, pictures and form answers
```

Four things worth knowing:

- **One contract, two backends.** Screens only know `TipsyApi` (`src/services/api/types.ts`). `demoApi` and `firebaseApi` both implement it.
- **The address is never public.** It lives in `events/{id}/private/location`. The rules open it to guests on the list, for the time the host chose. The map shows a random circle.
- **Counters belong to the server.** Places, unread messages and votes that count are written by Cloud Functions, and the rules refuse everybody else.
- **Your position stays on the phone.** It sorts the list there, and nothing else.

## Builds

`eas.json` has three profiles. All of them use the live backend.

| Profile | Gives | For |
|---|---|---|
| `development` | A debug build that loads its code from your computer | Trying native things, such as notifications |
| `preview` | An `.apk` to send to testers | Before the store |
| `production` | The bundle for Google Play | The store |

`version` in `app.json` is what people see; raise it for each release. EAS counts the build number by itself.

## More

| | |
|---|---|
| [`APP.md`](docs/renewal/APP.md) | Every screen and flow, where things live, how to test |
| [`DATA.md`](docs/renewal/DATA.md) | Collections, who reads what, how long it is kept |
| [`DESIGN.md`](docs/renewal/DESIGN.md) | The door, colors, type, words |
| [`FEATURES.md`](docs/renewal/FEATURES.md) | What Tipsy is meant to be |
| [`ISSUES.md`](docs/renewal/ISSUES.md) | Known problems, fixed and open |
| [`docs/release/`](docs/release/) | Everything for the store |

Not there yet: a screen to work through reports, checked email addresses, Google and Apple sign-in, payments (a price is only a label), crash reports.
