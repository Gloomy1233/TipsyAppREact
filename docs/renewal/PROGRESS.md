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
