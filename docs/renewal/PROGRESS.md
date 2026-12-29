# Renewal progress

Each step adds a section at the bottom.

## 00 Prompts
- Branch: `renewal/00-prompts`
- Added the run order, the rules and the 13 step files. No app code was read or changed.
- Decision: CodeGraph is the code-tree MCP, because it supports TypeScript and Expo Router.

## 01 Setup
- Branch: `renewal/01-setup`. No app code changed.
- **CodeGraph 1.6.7**: installed globally with npm, telemetry off, registered in `.mcp.json`. Index: 98 files, healthy, and an `explore` query returned the right source. The MCP command was started on Windows the way `.mcp.json` declares it and listed `codegraph_explore`. Not yet used from inside a Claude session.
- **Plugins** at project scope: `expo@claude-plugins-official`, `firebase@firebase`, `building-react-native-apps@callstack-agent-skills`, `testing-react-native-apps@callstack-agent-skills`. All installed and listed as enabled. Expo and Firebase add about 4,700 tokens to every session.
- **CLAUDE.md** written.

### Baseline (2026-12-29, Node 20.11.0, npm 10.2.4)
| Check | Result |
|---|---|
| Install | Works with `--legacy-peer-deps`. React Native 0.81 warns that it wants Node 20.19.4 or newer |
| Type check | **Fails**: 14 errors, all TS7006 (implicit `any`) in `src/services/api/firebaseApi.ts` |
| Lint | **Not set up**: no config, and `npm run lint` installs ESLint and edits `package.json`. With a temporary `eslint-config-expo`, `app` and `src` give 4 errors and 27 warnings. The errors are `rules-of-hooks` on `useLiveBackend` (`welcome.tsx`) and `useDemoBackend` (`services/api/index.ts`), which look like plain functions named like hooks |
| Tests | None exist |
| expo-doctor | 17 of 18 pass. `expo`, `expo-constants` and `expo-file-system` are a patch version behind |
| Cloud Functions build | Passes |
| Android | Starts in **Expo Go 54.0.8** on `Pixel_8_Pro_API_34`, no development build needed. Welcome screen and the first onboarding screen (through "Explore the demo city") work, with no JavaScript errors logged. Nothing beyond that was checked |

First screen: `before/welcome.jpg`.

### Found, not fixed
- `src/services/firebase/config.ts` hardcodes the live Firebase project, and the env version is commented out. An empty `.env` therefore uses the **live** backend, against what the README and `.env.example` say. Start with `EXPO_PUBLIC_USE_DEMO=1` for local work.

### Decisions
- Removed the prompt hook that CodeGraph's installer added: it put about 9 KB into a test prompt. Narrowed its auto-allow rule to `codegraph_explore`, and moved its instructions into `CLAUDE.md`.
- Reverted the ESLint install, because this step only allows fixes that unblock startup. Step 05 sets it up.
- The app was run against the demo backend only, to stay off live data.

### Left
- Items in `NEEDS-YOU.md`.

## 02 Understand
- Branch: `renewal/02-understand`. No app code changed.
- Wrote `APP.md` (screens, flows, data, structure, services, gaps, leads) and saved 44 more screenshots, 360 px wide, in `before/`.
- **How it was checked:** used in Expo Go 54 on `Pixel_8_Pro_API_34` with the demo backend, light and dark: sign-up, login, onboarding, a join request, publishing an event, a chat message, sign-out, and every route. Every path in `APP.md` exists, every route file has a row, and ten references were compared with the code.
- **Reproduced offline** with the installed libraries: the hidden address can be computed from public data, saving a profile throws on Firebase if a social link is blank, and nested timestamps are not converted.
- **Not checked:** the live backend (read only as code), iOS, the camera, uploading from the gallery, approving a request, and cancelling an event.

### Decisions
- The map is broken because CARTO has required a key since 30 November 2026. Left as is, because this step changes no code. Steps 03 to 06 should choose a map provider.
- Cleared Expo Go's data on the emulator to see a first launch. Location was denied so that the app uses its Athens default.

### Left
- Confirm the leads in "Problems noticed" (step 04). Most urgent: the address leak, profile saving, the map.
- A map key, in `NEEDS-YOU.md`.

## 03 Features
- Branch: `renewal/03-features`. No screen changed except the demo reset in Settings.
- **Features:** 32 ideas from four agents, two judges, then a choice of eight. `FEATURES.md` has the product in one sentence, the order, the groundwork and the rejected ideas. `features/` has one brief per feature. The signature is **The Knock**.
- **Demo city rebuilt** in `src/services/api/seed/`, because the user asked for every case to be testable by hand, for old features and for each new one. Ids and routes: `DEMO.md`. `RULES.md` and step 11 now require it for every feature.
- **Demo backend:** a saved city no longer survives a data update or the end of tonight's party, "Reset demo data" works at once, and screens update after a change, as they do with Firestore.
- New command: `npm run demo:check`.

### Checked
| Check | Result |
|---|---|
| `npm run demo:check` | Passes: 74 people, 32 parties, 148 requests, 371 messages, 93 photos, and every state at 34 different hours of the week |
| Type check | The 14 known errors in `firebaseApi.ts`, none new |
| Links | All demo photos and avatars load. Two dead ones were replaced |
| Emulator, demo backend, Expo Go | About 30 cases from `DEMO.md` opened. Used by hand: approving a guest, a privacy switch, demo reset, party chat button, asking to join as `newbie`, then seeing that request as the host `maria.k` |
| Briefs | A separate reviewer compared them with the rules, functions and code and found 25 problems. All were fixed in the text |

Not checked: Pass and Block, voting, uploading, dark mode with the new data, iOS, a small screen, and the live backend. The feature briefs are designs: none of their rules or functions was run.

### Decisions
- The step says no app code changes. The user's own words asked for the demo data, so `src/services/api/` and the reset button were changed, and nothing else.
- Kept two people-to-people features out (That Was Me, Kiosk Walk): they show a stranger who comes alone or who liked whom.
- The knock is tapped on the screen, not on the back of the phone. The motion sensor is unreliable in a pocket or a loud room.
- Push goes through Expo's service, because Firebase can't send to the iPhone token Expo gives. Every feature works without push.
- The briefs are a little longer than one page. The review showed that shorter ones left out things a builder needs.
- Demo photos are hotlinked from Unsplash and Pravatar, as before, so the demo needs a network.

### Left
- New leads for step 04 are in `APP.md` under "Found in step 03".
- The owner's list is in `NEEDS-YOU.md` under "From step 03".

## Feature checklist for step 11
Build in this order. Tick a feature only when its checks were run and its cases are in the demo city.

- [ ] 01 Pings (`features/01-pings.md`)
- [ ] 02 Key Hour (`features/02-key-hour.md`)
- [ ] 03 The Knock (`features/03-the-knock.md`)
- [ ] 04 At the Door (`features/04-at-the-door.md`)
- [ ] 05 Named Keys (`features/05-named-keys.md`)
- [ ] 06 Give Me a Job (`features/06-give-me-a-job.md`)
- [ ] 07 Three Songs Left (`features/07-three-songs-left.md`)
- [ ] 08 Lift Note (`features/08-lift-note.md`)
