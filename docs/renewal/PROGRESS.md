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

## 04 Audit
- Branch: `renewal/04-audit`. No app code changed.
- **`ISSUES.md`**: 6 P0, 29 P1, 61 P2. It comes from 120 findings by four reviewers, each checked by a second agent, then merged. Two problems were added from running the app (P2-14, P2-18).
- **`audit/`**: the scripts that prove the worst ones, for steps 05 and 06 to turn into tests.
- The six P0s affect the live app if its rules match this repo. They are at the top of `NEEDS-YOU.md`.

### Checked
| Check | Result |
|---|---|
| P0-1 to P0-6 | All shown by running, on local Firestore, Storage, Auth and Functions emulators with this repo's rules and functions |
| App on `Pixel_8_Pro_API_34`, Expo Go, live code path | P0-4 (crash on Home) and P0-5 (hijacked chat) seen in the app. Also seen: P1-5, P1-8, P1-11, P1-12, P1-14, P1-16, P1-17, P1-19 |
| Scripts | Five control checks were refused, as they should be, so the setup is valid |
| File references in `ISSUES.md` | All 233 exist |

Not checked: most P2s and about half of the P1s were only read. Not looked at: iOS, a release build, the live project, real speed. The local emulators don't enforce indexes, so P1-1 and P1-2 rest on reading.

### Decisions
- The checkers disproved no whole finding, which is unusual, so more than the P0s was run. That corrected two points: bottom sheets are **not** covered by the keyboard, and your own "Attending" list does load.
- The app has no switch for local emulators, so a copy outside the repo was used. Step 05 could add one, never on by default.
- P0-6 was raised from P1, because it is data exposure. P1-25 (saving a profile) was raised from P2, because it fails for nearly everyone.
- P1-29 (location inside photos) stays unconfirmed: it needs a real phone's camera.
- Owner, 2026-12-30: only testers use the live app. It stays open, with no real home addresses, until the step 06 fixes are live.

### Left
- `Android Studio\jbr`, named in `RULES.md` for Gradle, is incomplete on this machine. `C:\Program Files\Android\Android Studio1\jbr` is complete.
- Everything in `ISSUES.md`.

## 05 Foundation
- Branch: `renewal/05-foundation`. The app looks and behaves the same.
- **Checks:** `npm run check` runs types, lint, tests, demo city and security rules at once, in about a minute. `.github/workflows/check.yml` runs it on every push. What it covers: `APP.md`, "Checks".
- **Tests:** 37 in the app (flows through the real screens, and logic) and 41 on the security rules. Nine of those 41 describe known holes from `ISSUES.md` and will demand attention once step 06 closes them.
- **Types:** the 14 old errors are gone, `any` is refused by lint, and every Firestore document is checked when read (`converters.ts`). Bad ones are skipped, so they no longer crash the app.
- **Errors:** one place (`src/services/errors.ts`, device log only) and an error screen per route.
- **Data access:** no screen called Firebase directly. Lint now keeps it so.
- **Live code on local emulators:** `EXPO_PUBLIC_EMULATOR_HOST`. Off by default.
- **Removed:** `react-native-maps`, `expo-device`, `expo-file-system`, `app.config.js` (only held the unused Google Maps key), `utils/maps.ts`, `theme/mapStyle.ts`, and unused helpers and types.
- **Expo:** SDK 54 brought to its latest patches. **SDK 55 and later: not done**, blocked by Node (`NEEDS-YOU.md`).

### Checked
| Check | Result |
|---|---|
| `npm run check` | Passes, also in a fresh copy installed with `npm run setup`, and on GitHub (first run: 2 minutes) |
| Does it fail when it should? | Yes. A type error, a function type error, an `any`, a wrong party state and an opened address rule were planted together: all six parts failed, each for its own reason. Then reverted |
| `expo-doctor` | 18 of 18 |
| Emulator, demo city | Onboarding, Home, requests inbox, asking for a spot, live mode, a chat message with reply. A planted crash showed the new error screen |
| Emulator, live code on local emulators with functions | Sign-in, asking, approval with address and chat, correct chat time, publishing a party. A party, story and chat without required fields no longer crash Home or Chats |

Not checked: iOS, uploads, dark mode, a release build and the live project.

### Decisions
- Upgrade stopped at 54. SDK 55 installed, type-checked and bundled, but its dev server crashes on Node 20.11 (`util.styleText`), so it was reverted.
- Four unused packages stay, because planned work names them: `netinfo`, `expo-notifications`, `expo-secure-store`, `expo-video`.
- Rules tests have their own package in `firebase/tests/`, so the app doesn't install the Firebase tools.
- Known holes are tests that pass while the hole is open and fail when it closes, so step 06 can't forget to turn them into normal tests.
- The Firestore emulator crashes on this PC with Java 17 and 21 and works with 11. The runner prefers 11.
- `README.md` and `.env.example` said an empty `.env` gives the demo. It gives the live project, so both were corrected.
- No demo cases were added: no feature changed.

### Notes for the Expo upgrade
- Go 55, then straight to 57 (`expo@57.0.9` or newer), then 58. 56 and early 57 leak memory with reanimated.
- 55: remove `newArchEnabled` and `edgeToEdgeEnabled` from `app.json`; `@types/react` 19.2; Android push throws in Expo Go.
- 56: `fetch` becomes Expo's own, so test uploads (`fetch(localUri)` in `firebaseApi.ts`); TypeScript 6; iOS 16.4 at least.
- 58: Node 22.13. Raise `node-version` in the workflow too.

### Left
- Everything in `ISSUES.md`. Three entries have a **Step 05** line with what is done.

## 06 Fixes
- Branch: `renewal/06-fixes`. All P0 and P1 are fixed in the code, and 52 of 61 P2. Each entry in `ISSUES.md` has a **Step 06** mark with its commit or the reason it waits. **Nothing is live** until the owner deploys (`NEEDS-YOU.md`).
- **Rules:** rewritten from "no access". Every write is checked for keys, types and sizes; photos open only for the people they are for.
- **Functions:** hosts answer through `decideRequest`, which knows the places left. Counters are counted again instead of added to, so a trigger that runs twice does no harm. Node 22, because Google switched 20 off.
- **App:** random map points, keyless maps, age limits, private plans, a wizard that keeps drafts, photos without their location, sending that survives bad signal, finishing a sign-up that was cut off, room for the keyboard, live mode readable in the light theme.
- **New:** `firebase/repair.mjs` for data written before the new rules. Dry run by default, never run live.

### Checked
| Check | Result |
|---|---|
| `npm run check` | Passes |
| Rules and functions tests | 98 pass, covering what is allowed and what must be refused |
| App tests | 74 pass (real screens on the demo backend, and logic) |
| Emulator, demo city | Onboarding, Home, Explore list and map, event page, live mode, wizard, requests, chat, stories, settings, sign-out |
| Emulator, live code on local Firebase emulators | Sign-up with birthday, asking, a stranger's approval refused, the host's approval, address and chat, group message, photo upload, check-in, comment, deleting a photo with its file, publishing a private party, approving as host, starting without a connection |
| The repair | On test data, and once on the local emulator: dry run, write, dry run finds nothing |

Not checked: the live project, iOS, a release build, dark mode, taking a photo with the camera, whether the new indexes are enough (the emulators don't enforce them), and an old app version against the new rules.

### Decisions
- The step file says no subagents, so the rules were written here and not by the Firebase rules agent.
- A birthday is set once and kept private; others see only the age.
- Guests can read the address until 48 hours after the end.
- Private parties hide description, rules, playlist and dress code from outsiders.
- Outsiders see a small guest preview without check-in times instead of the guest list.
- OpenFreeMap instead of CARTO: no key. Address search on a button, because Nominatim forbids search-as-you-type.
- Two switches were removed because nothing stood behind them: push (back with push in step 10) and "Friends attending".
- A party's times are shown on the party's clock, with our own conversion: the dayjs timezone plugin is wrong on Android.
- Added `@react-navigation/native` (Expo Router already uses it), to ask before leaving unsaved edits. `expo-crypto` gives the random map points, `expo-image-manipulator` makes photos smaller and removes their location.

### Left
- **Step 07 to 09:** P2-58, P2-60, the rest of P2-57; white status bar icons on a photo opened from live mode.
- **Step 10:** P2-28 (friends filter), P2-32, P2-38, P2-40, P2-47, P2-48 (session token), search by name.

## 07 Design system
- Branch: `renewal/07-design-system`. The look is "The Door"; why, and every rule: `DESIGN.md`. Images: `after/`.
- **Tokens:** `src/theme/palette.ts` is the only file with color values, for day and night. `motion.ts` has the durations and curves. New fonts: Sofia Sans Extra Condensed and Commissioner.
- **Kit:** every component of the step, and new: `Dialog`, `IconButton`, `Loader`, `TabBar`, `Fact`, `FieldNote`, `Door`, `PartyDoor`, `PartyMap`, `JoinSheet`, `EventStateBadge`. 95 icons in one style with six movements.
- **Screens:** the event page is the rebuilt proof screen. All others moved to the new tokens and parts, so nothing looks half done, but keep their old layout: that is 08 and 09.
- **Gallery:** `gallery`, development only.
- **Fixed on the way:** "System" theme now follows the phone while the app runs; P2-57, P2-58, P2-60 in `ISSUES.md`.

### Checked
| Check | Result |
|---|---|
| Every part of `npm run check` | Passes: types, lint, 77 app tests, demo city, 98 rules and functions tests |
| Contrast, measured by `tests/unit/contrast.test.ts` | Over 70 pairs per theme, all text 4.5 or more |
| Values outside the tokens, before and after | Colors 89 to 0, odd corners 5 to 0, gradients 17 to 2 (shade on photos), capitals 5 to 0 |
| Emulator, day and night | Gallery and the screens. By day only: sign-in, sign-up, onboarding. By night only: edit profile, search, one photo. Not opened: finishing a cut-off sign-up, new story |
| Largest text (200%) | Gallery in both themes; home, explore, chats, event page and requests by day |
| Small screen (360 by 640 dp) | Home, event page, map, new event, gallery |
| Animations off in the phone | Doors jump to their place, the event page opens normally |
| Touch targets | Measured on six screens; the ones under 48 dp were widened |
| Door movement on the emulator's graphics card | A frame every 17 ms (half of them), 90% within 20 to 32 ms, in Expo Go's slower development mode |
| Release bundle (`expo export`) | None of the gallery's texts are in it, the welcome text is |

Not checked: a real phone (haptics, brightness, battery), iOS, TalkBack read aloud, a release build's speed. `expo-doctor` still warns that `@react-navigation/native` is newer than Expo expects, as in step 06.

### Decisions
- Lucide is a development dependency: a script copies the lines we use, so patches and movements are ours and the app carries 95 icons instead of all.
- `expo-blur` was removed, nothing uses it.
- Contrast won over exact paint: pastel text on a day wall can't be read, so each paint has a dark "mark" by day.
- The story ring is a dark coral by day for the same reason.
- Withdrawing a request asks first. It was one tap.
- Interests without a fitting icon show none, instead of a star.
- Demo: likes and comments in the inbox carry their photo, as live does. `SEED_VERSION` 4.
- Tests run with reduced motion, so they don't wait for doors.

### Left
- **08 and 09:** layouts of all other screens.
- **Step 13:** the app icon and splash image are still the old purple T; only the colors around them changed.
- White status bar icons on a photo opened from live mode.
- Titles of notifications come from the server with an emoji.

## 07b What the user asked for after trying step 07
Same branch, 2026-12-30.
- **Two looks:** pastel and neon, each by day and by night. Chosen at the first start and in Settings.
- **Cards and event page** show the whole photo, melting into the party's color. Cards show date, place, host and "24 of 24" with lit windows; "0 of 30" too.
- **Event page:** days, hours, minutes and seconds to go, how full the house is, tap for the whole photo. Profiles: whole cover, everything centered.
- **Doors** redrawn: the leaf swings out, a lit room, light on the floor. The plus in the tab bar stands out with a rim and a shadow.
- **Cover video:** up to 20 seconds, with a still taken from it or an own photo. The same player now also plays videos in albums and stories, where they were stills.
- **Host it again:** a past party filled in on the same weekday; its guests hear first; its album can be opened to the new list, to look at only.
- **Fixed on the way:** white system buttons on light walls (three-button phones); switches without a knob by night; the place in uploaded videos; publishing a party with every field filled in would have gone over the rules' limit of 1000 expressions.

### Checked
| Check | Result |
|---|---|
| Every part of `npm run check` | Passes: types, lint, 91 app tests, demo city, 105 rules and functions tests |
| Emulator | Look chooser, Home, event page and Settings in both looks; map, chat and live mode in neon; profile, dashboard, albums, stories, hosting again. Largest text on Home and the event page |
| Cover video | A clip recorded on the emulator, picked, still made, played |
| Place in videos | Blanked on the emulator in a file made for it, same size after. Android's own picker already removes it |

Not checked: a real phone, iOS, and uploading a video to a Firebase project (the demo keeps files on the phone).

### Decisions
- The server opens an old album, not the host's phone: less to trust, and the rules' limit.
- Guests of the next party look at the old album; liking, commenting and adding stay with those who were there. The message to last time's guests says that their album opens.
- One album opens to the three newest parties at most.
- A cancelled party never happened: "Set a new date" fills in the form but nothing follows it.
- A video whose format can't be checked for a place is refused, not sent.
- `expo-navigation-bar` and `expo-file-system` added: system buttons, and reading a video without loading all of it.
- `SEED_VERSION` 5.
- Neon got its own six colors after the user found the first set too close to pastel: hot pink, electric cyan, acid yellow, laser green, electric blue, ultraviolet on blue-black. Names in code stay, they stand for jobs.

### Left
- Videos are sent as filmed, up to 50 MB for a cover. Making them smaller needs a server or a native module.
- The host can't close an opened album afterwards.
- Changing date and place of a party that is still to come: not possible yet, only hosting a past one again.

## 08 Main screens
- Branch: `renewal/08-main-screens`. First launch to the approval, rebuilt. Images: `after/`, by night and with `-day`.
- **Getting in:** two short steps instead of a form and three onboarding pages. Password reset. "Look around first" opens the demo city without an account.
- **Home:** my own nights as doors with what is due ("2 knocking", "On now"), then the city night by night. A place can be named instead of sharing the location.
- **Explore:** tonight, tomorrow, weekend and kind as chips, the rest in one sheet. The map draws and clusters in MapLibre alone; Leaflet is gone.
- **Event page:** once you have asked, the address card comes first. Directions, playlist, "Read more", reports with a reason.
- **At the door:** let in, pass, let in after all. Blocking asks first.
- **Hosting:** three short steps, then a preview and extras that can all stay empty.
- **Kit:** `StepBar`, `BottomBar`, `SectionHeading`, `PickField`, `LongText`; every sheet stays above the keyboard.

### Screens
| Step | Screens |
|---|---|
| **08, done** | `/`, `look`, `welcome`, `login`, `register`, `finish-profile`, `home`, `explore`, `event/[id]` with its sheets, `event/[id]/requests`, `event/new` |
| **09, done** | `chats`, `chat/[id]`, `profile`, `user/[id]`, `edit-profile`, `friends`, `search`, `notifications`, `requests`, `settings`, `dashboard`, `event/[id]/edit`, `event/[id]/live`, `event/[id]/album`, `media/[id]`, `story/[ownerId]`, `story/new`, `blocked` (new) |

`gallery` is for development only.

### Checked
| Check | Result |
|---|---|
| Every part of `npm run check` | Passes: types, lint, app tests, demo city, rules and functions tests |
| Emulator, large screen, day and night | The whole path in pastel: sign-up, Home, Explore, asking as Nia, letting in as Alex, the open address, hosting and publishing. In neon only the event page, the door, Extras and the map |
| Small screen (360 by 640 dp) | Home, map, filters, event page, the door, all four hosting steps |
| Largest text (200%) on the small screen | Home, Explore, event page, the door, first hosting step |
| Location refused | The sheet offers Settings or a city by name; Thessaloniki works |
| No network | Demo city and saved map tiles still show. The "No signal" states only in the gallery and in tests |

Not checked: a real phone, iOS, TalkBack read aloud, a real reset email, and the live backend.

### Decisions
- No looking around in live data before signing in: event documents hold names of hosts and guests and the rough place of a home. A public list made by the server would allow it; step 10 may.
- Onboarding is gone: role and interests changed nothing. They stay in Edit profile.
- "Featured" is gone from Home: nothing ever set it. The field stays.
- Invite only is no longer offered until invites exist.
- A no can become a yes; a block can't.
- "Tonight" isn't remembered, or tomorrow's list would look empty.
- No "search this area": all parties around the chosen place are on the map already.
- A cancelled party says who was on the list, not who was there.
- New person `halfway`, whose sign-up was cut off. The stored demo data is unchanged, so `SEED_VERSION` stays 5.

### Left
- **Step 10:** three indexes for `isFeatured` are unused now.
- Small maps take a few seconds the first time, while the map code loads.

## 09 Other screens
- Branch: `renewal/09-other-screens`. Every screen in the table above is rebuilt. Images: `after/`, by night and with `-day`; live mode and stories are always dark.
- **Settings:** look, who can find me, what I hear about, where I am, blocked people, sign out, delete my account.
- **Block and report:** people can be blocked and unblocked. Reports also for stories, photos and messages.
- **Your party:** time, place, price, access and guests can be changed after publishing. Only changes are saved, and guests hear about a new time or address.
- **What's new:** likes come together, a friend request is answered on the spot, five kinds of news can be switched off.
- **Live mode:** tonight, wall, people. A closed poll takes no votes and shows how it ended.
- **Chats:** mute, copy, report, reply from one menu. Photos open.
- **Words:** all text is in `src/copy/en.ts` and follows one list of words (`DESIGN.md`, "Words"). The lint refuses text anywhere else.
- **Kit:** `Menu`, `RowGroup`, `useLeaveGuard`, `useScreenReader`.

### Checked
| Check | Result |
|---|---|
| Every part of `npm run check` | Passes: types, lint, 145 app tests, demo city, 108 rules and functions tests. Functions build |
| Emulator, demo city | All 17 screens and `blocked` in pastel by day and night, five of them in neon. By hand: block, unblock, a friend request in "What's new", menus, the delete and reset dialogs |
| Largest text (200%) | All 17 screens, plus Explore, the event page, the door and hosting |
| Small screen (360 by 640 dp) | 13 of the 17 screens |
| TalkBack | Focus followed through the event page and its dialog, chat, live mode, the door and a story: order right, dialogs hold the focus, stories wait |
| Names and roles | New test opens 31 screens and fails if something to tap has no name or role. Proved by taking a label away |
| Contrast | Computed for all looks (test from step 07) |

Not checked: TalkBack's voice (the emulator shows where it is, not what it says), a real phone, iOS, and the live backend. Deleting an account, saving an edited party and muting ran in tests on the demo backend, not by hand.

### Decisions
- Blocking and deleting an account are shown only where the backend can do them (`backendHas`). Until step 10 that is the demo city.
- Answers from a host and called-off parties can't be switched off. There is no push switch until push exists.
- "Forget where I am" stops looking until asked again.
- Followers are gone from profiles, a rating shows only once there is one.
- A host can take a photo off their own wall; the rules already allowed it.
- Stories can be seen by everyone on Tipsy, so the page for a new one says so.
- No transitions between a card and its page, and no moving rows in long lists: the gain is small and FlashList can lose rows.
- FlashList's `maintainVisibleContentPosition` is off in lists of rows. It hid the first row while the list settled.
- Texts of notifications stay with the functions that write them; the demo repeats them. They need their own translation.
- `SEED_VERSION` is 7.

### Left
- **Step 10, server side:** `blockUser`, `unblockUser` and `subscribeBlocked` with a `blocks` collection, enforced in rules for messages, requests and friend requests, and left out of lists. `deleteAccount` as a function: profile, photos, stories, messages, friends, own parties called off, then the sign-in. Then turn both on in `backendHas`.
- **Step 10:** the rules and functions changed here (`settings.quiet`, reports of stories, news of a new time or address) reach the live project with the next deploy.
- **Before translating:** `pluralize` knows English only.

## 10 Backend
- Branch: `renewal/10-backend`. The data design for all eight features is in `DATA.md`, and it is built: rules, indexes, functions, both backends, demo cases. **No new screens:** those are step 11.
- **Rules** for 17 new kinds of documents, and the address now waits for "Still coming?" where a host wants that.
- **Functions:** codes, jobs, leaving, friends you bring, pings, the door, thank-yous, neighbours, counts for live mode, clean-up, limits against spam.
- **Blocking and deleting an account** work on the live backend, and `backendHas` is gone. Search by name works, in Greek too.
- **Demo city:** 8 new parties, 7 codes, 5 kinds of news. `SEED_VERSION` is 8.
- **Local Firebase with the demo city:** `npm run emulators`. `npm run emulators:check` runs the live backend code against it.
- **Old data:** `repair.mjs` also fills in search words and removes old push tokens and positions. Without `--write` it only reports; tested both ways.

### Checked
| Check | Result |
|---|---|
| `npm run check` | Passes: types, lint, 161 app tests, demo city, 209 rules and server tests. Each new collection has allowed and refused cases |
| `npm run emulators:check` | Passes, 11 parts: the real `firebaseApi` as six people against rules and functions |
| App on Android, local Firebase | Signed in as Alex: Home, inbox with the new kinds, an open address, one that waits, letting Jun in, blocking Jun. Signed out, in as Jun: on the guest list, and Alex looks gone |
| Seeding | Refuses another project, host, key file or option. A test reads all 1,981 documents with the live models and finds no address in public |

Found that way and fixed: after signing out, the next person on the same phone could still see what the first had loaded. An address that waits for an answer said "check your signal".

Not checked: the live project (never touched), the new indexes (the emulators don't enforce them), a ping on a real phone, uploads, the scheduled job outside its tests, iOS. The Android emulator that was already running had frozen, so a fresh one was used (`Medium_Phone_API_34`).

### Decisions
- What the briefs left open is decided at the end of `DATA.md`.
- The rules were written here, not by the Firebase plugin's rules agent: the step says no subagents.
- The city is filled in before the functions start. Filling it afterwards kept every real event waiting for minutes.
- Song votes are counted on the host's phone and codes on the server: a wrong song is a joke, a wrong guest isn't.
- `emulators:check` is not part of `npm run check`: too slow for every commit.
- Left open with a reason in `ISSUES.md`: P2-32, P2-38, P2-40, P2-48. Dropped: "Friends attending".

### Left
- **You:** the deploy, in the order in `NEEDS-YOU.md`, before anybody gets this app version.
- **Step 11:** the screens, the page behind the lift note, and asking for permission to send pings.

## 11 Feature 01: Pings
- Branch: `renewal/11-pings`. What changed from the brief is at the end of `features/01-pings.md`.
- **New:** the offer after asking for a spot and after publishing, "has seen it" under a waiting request, three switches in Settings, reminders 2 hours before, a tap on a ping opens its place. In the demo, hosts look and answer by themselves, and Settings sends any ping in 5 seconds.
- The server half is from step 10. No rule or function changed. `SEED_VERSION` is 9.

### Checked
On `Medium_Phone_API_34` with Expo Go and the demo city, twice from a wiped app.

| Check of the brief | Result |
|---|---|
| 1. No prompt before the first request | Passes. Only "Tell me" opens it |
| 2. "Tell me", Home, ping, tap | Passes. "You're in", weekday and area only. The tap lands on the open door |
| 3. Refused | Passes. Nothing is promised, and it isn't offered again. Settings asks once more on a tap, then pings work |
| 4. `e_open_air` as Alex, then as Maria | Passes. "Maria hasn't seen this yet" became "Maria has seen it" |
| 5. Called off or moved | Passes, unit test |
| 6. Rules for `private/push` and `seenAt` | Passes, rules tests from step 10 |
| Also by hand | A message ping and its tap, the host's offer, signing out (0 reminders left), a force stop, dark mode, the largest text |
| `npm run check` | Passes, all six parts |

Found on the emulator and fixed, after the tests had passed: a force stop deleted the reminders for good. A ping was hidden when the app was put away on that party's screen. A host faster than the sheet left "We'll ping you" standing. In Expo Go a refusal had no way back.

**Not checked:** a ping from the real server, which needs a build. **A tap on a ping while the app is closed:** Expo Go starts on Home, because it doesn't pass the tap on; our side is tested with a fake phone only. iOS.

### Decisions
- Reminders are set again after every start: the phone's own list can't be trusted.
- Signing out without a signal is refused while this phone gets pings.
- `npm run emulators:check` was not run, because `firebase*.ts`, rules and functions are unchanged.
- Expo Go was installed on `Medium_Phone_API_34`, which didn't have it. The usual emulator was too slow after 8 hours and isn't ours to restart.

### Left
- After the first real build: the two unchecked points above (`NEEDS-YOU.md`), and a white notification icon (step 13).

## 11 Feature 02: Key Hour
- Branch: `renewal/11-key-hour`. What changed from the brief is at the end of `features/02-key-hour.md`.
- **New:** a guest's key on the address card, "Still coming?", the turn of the key, "I can't make it" for every guest. The host counts heads, asks again and takes spots back. Three choices for the address when hosting. A reminder when the key opens, "Still coming?" on Home.
- **Demo:** 8 more parties, guests who answer by themselves, and "No signal" in Settings. `SEED_VERSION` is 10.
- The server half is from step 10. No rule or function changed. In `firebaseFeatures.ts` one message: a yes the rules refuse says the hour isn't open, not "no access".

### Checked
On `Medium_Phone_API_34` with Expo Go and the demo city, as Alex and as Dimitris.

| Check of the brief | Result |
|---|---|
| 1. Before the hour | Passes. The card says when. A test finds no address in the event on the phone |
| 2. Yes, then as the host | Passes by hand. The street appeared for Alex, and Dimitris saw "Coming, 1 and 2 friends" |
| 3. "I can't make it" | Passes. The spots are free, and asking again works |
| 4. Over | Passes. Gone for the guest, also with the page open. A test sees it still there for the host |
| 5. Rules | Pass. New: a guest who said yes and was taken off the list. The others are from step 10 |
| 6. No `keyHour` | Passes. `e_soon_in` and `e_house_next` as before |
| Also by hand | Head count with answers every 6 seconds, "Ask again", offline, an opened address staying offline, killing the app while a yes waits, dark mode, the largest text, the address choice in edit |
| `npm run check` | Passes, all six parts |
| `npm run emulators:check` | Passes, 11 parts, because a line in `firebaseFeatures.ts` changed |

Found by trying and fixed: a yes said offline was forgotten on leaving the page. Editing a party nine days away said "the start is close". A party never loaded waited forever under "No signal".

**Not checked:** iOS, a small screen, the haptic and the look of the full turn of the key (seen going into the lock, not frame by frame), "Take the spot back" by hand (tests only), the reminder on a real phone (tests with a fake one).

The emulator and dev server that were already running were left alone. This step used its own on ports 5570 and 8082, with software graphics: two emulators on the graphics card froze the picture.

### Decisions
- The yes is sent first and the key turns second, so the animation never promises an address the server refuses.
- Someone who reads the page on a phone with a wrong clock sees the question early or late, never the address early.
- The host's list is unchanged for parties without a key hour.
- Parties made from now on default to "On the day". Existing ones keep "Right after I let them in".
- A demo guest let in again after "I can't make it" now has to answer again, as on the server.

### Left
- Features 03 to 08.

## 11 Feature 03: The Knock
- Branch: `renewal/11-the-knock`. What changed from the brief is at the end of `features/03-the-knock.md`.
- **New:** knock on the door in the join sheet, your knock as dots while you wait, a button that plays it in the host's hand, and the door that opens once when the host says yes.
- **Demo:** knocks of every kind on `e_host_busy`, one new party with a yes not seen yet (`e_yes_new`). `SEED_VERSION` is 11.
- The server half is from step 10. No rule, function or `firebase*.ts` changed.

### Checked
On `Medium_Phone_API_34` with Expo Go and the demo city, as Alex and as Sofia. The rhythms were read from Android's own vibration log.

| Check of the brief | Result |
|---|---|
| 1. Knock, played back, the ninth tap | Passes. Nine taps, eight dots |
| 2. The host plays it | Passes. 160, 620, 160, 620, 160 ms came out as 216, 576, 214, 571, 169 on a slow emulator. The broken one: two gaps, 2 seconds |
| 3. The door opens once | Passes. Not on the second visit, and not after closing the app |
| 4. Leaving during playback | Passes. The vibration stops |
| 5. Unit tests for `knock.ts` | Pass, 13 |
| 6. Rules | Pass. New: a knock can't be changed while it waits, and asking again may bring another |
| Also by hand | Without a signal knock and message stay, an answer while the sheet is open, neon, the largest text, reduced motion from asking to the yes, the host's two short knocks |
| `npm run check` | Every part passes: types, lint, 241 app tests, demo city, 211 rules and server tests |

Found by trying and fixed: beats bunched up when each one drew the screen again. "You're in" could be read for a moment before the door. A quick knock looked like one line of dots. Letting somebody in vibrated twice at once.

**Not checked:** how strong the knock feels on a real phone, a real screen reader, a small screen, iOS.

The emulator is ours (port 5570, software graphics). It crashed twice by itself and once drew everything black, Android's own settings too.

### Decisions
- One button "Clear it" for two that would have done the same.
- The door opens once per yes. After a week a yes is old, so a new phone doesn't open them all.
- The dots and the shaking photo are enough alone, for phones that don't vibrate.
- `npm run emulators:check` was not run, because nothing it covers changed.

### Left
- Feel it on a real phone (`NEEDS-YOU.md`). Expo Go is enough.
- Features 04 to 08.

## 11 Feature 04: At the Door
- Branch: `renewal/11-at-the-door`, one commit. The user asked for features 04 to 08 in one go, with few tests.
- **New:** "I'm downstairs" with your knock, which bell to ring, who comes down, the cards for whoever opens, and a door screen that stays on. New package `expo-keep-awake`. `SEED_VERSION` is 12.
- The server half is from step 10.
- **Checked:** types, lint, demo city, 3 flow tests (ring and be let in, nobody watching and a second ring refused, take a ring and check the guest in).
- **Not checked:** the emulator, a real phone, a screen reader, iOS, and the checks of the brief that need them.
- **Left out or changed:** the demo button "Send me a knock". The rings waiting at `e_host_live` show the stack.

## 11 Feature 05: Named Keys
- Branch: `renewal/11-named-keys`, one commit. The user asked for features 04 to 08 in one go, with few tests.
- **New:** codes to invite one person or ten, a first name for each friend, a key for a friend who comes alone, and the page behind a code. Invite-only can be chosen again. `SEED_VERSION` is 13.
- The server half is from step 10.
- **Checked:** types, lint, demo city, 7 tests (a code in lower case, four that fail with their own words, key and "can't come" against the count, no street in the shared text).
- **Not checked:** the emulator, a real phone, a screen reader, iOS, and the checks of the brief that need them.
- **Left out or changed:** the brief's demo codes `SHUTXX`, `AGE23X`, `BANNED`, `PARTED`: `CLOSED` and `PASTED` do the same, a too young and a blocked guest have no code of their own yet.

## 11 Feature 06: Give Me a Job
- Branch: `renewal/11-give-me-a-job`, one commit. The user asked for features 04 to 08 in one go, with few tests.
- **New:** three small jobs a host can offer and a guest can take, with a tag and a reminder on the night. `SEED_VERSION` is 14.
- The server half is from step 10.
- **Checked:** types, lint, demo city, tests for the time rules, giving the music back, the door's second tap, and rings reaching whoever has the door.
- **Not checked:** the emulator, a real phone, a screen reader, iOS, and the checks of the brief that need them.
- **Left out or changed:** on the request card a job somebody else got meanwhile reads "Offered a job somebody has by now".

## 11 Feature 07: Three Songs Left
- Branch: `renewal/11-three-songs-left`, one commit. The user asked for features 04 to 08 in one go, with few tests.
- **New:** the host ends the night with three last songs, the room picks the very last, the phone becomes a sign, and guests can slip out with a thank-you. `SEED_VERSION` is 15.
- The server half is from step 10.
- **Checked:** types, lint, demo city, tests for the winner, hold and take back, the tie, and slipping out with a note.
- **Not checked:** the emulator, a real phone, a screen reader, iOS, and the checks of the brief that need them.
- **Left out or changed:** "Start an ending in the rooftop party" in Settings: `e_ending` shows the guest's side. Twelve notes and a reported one.

## 11 Feature 08: Lift Note
- Branch: `renewal/11-lift-note`, one commit. The user asked for features 04 to 08 in one go, with few tests.
- **New:** a note for the lift with a code, the neighbour's page without app or name, the card in live mode, and "Tell the room". New packages `expo-print`, `expo-sharing`, `qrcode-generator` (MIT). `SEED_VERSION` is 16.
- The server half is from step 10.
- **Checked:** types, lint, demo city, 3 flow tests, and the real web page against the local rules (3 tests: sent, changed, answered; no false "Sent"; no buttons when over). The full `npm run check` ran at the end, for features 04 to 08 together. It found one real gap, now fixed in 04: Home shows ten nights, and a party waiting for "Still coming?" could fall off the end. It now always stays.
- **Not checked:** the emulator, a real phone, a screen reader, iOS, and the checks of the brief that need them.
- **Left out or changed:** nothing. The page is **not published**: see `NEEDS-YOU.md`. Printing, the PDF and scanning the code were not tried.

## Feature checklist for step 11
Build in this order. Tick a feature only when its checks were run and its cases are in the demo city.

- [x] 01 Pings (`features/01-pings.md`)
- [x] 02 Key Hour (`features/02-key-hour.md`)
- [x] 03 The Knock (`features/03-the-knock.md`)
- [x] 04 At the Door (`features/04-at-the-door.md`). Built and tested in code, not yet tried on the emulator
- [x] 05 Named Keys (`features/05-named-keys.md`). Built and tested in code, not yet tried on the emulator
- [x] 06 Give Me a Job (`features/06-give-me-a-job.md`). Built and tested in code, not yet tried on the emulator
- [x] 07 Three Songs Left (`features/07-three-songs-left.md`). Built and tested in code, not yet tried on the emulator
- [x] 08 Lift Note (`features/08-lift-note.md`). Built and tested in code, not yet tried on the emulator

## 12 Final review
- Branch: `renewal/12-final-review`. The user asked to do what step 11 skipped first, and to stay inside the last 9% of the weekly limit. So: one narrow server review and no workflow of eight agents.
- **What step 11 left out, now built:** "Send me a knock" and "Start an ending in the rooftop party" in Settings (demo, as Alex), twelve thank-yous (`e_host_notes`), a code from someone who blocked me (`BANNED`), a party tomorrow on any day (`e_tomorrow`). `SEED_VERSION` is 17.
- **Fixed:** four P1 and P2 on the server (P1-31, P1-32, P2-66, P2-67), the "Loading the party" label on loaded screens (P1-30), codes that outlived signing out (P2-62). All in `ISSUES.md`, "Final review".
- **By hand on the emulator, demo backend:** as host (the door, the queue, holding the ending, three songs), as guest (ring and be let in, the ending, no signal), as a new user (a code before signing up, sign-up, taking the key, Home, Explore, Chats).
- **Not reviewed:** speed and cost, and the whole interface against `DESIGN.md`. **Not tried:** a real phone, iOS, TalkBack by ear, the largest text on the step 11 screens, giving a job by hand, printing the lift note, `npm run emulators:check`.
- **Decided by the owner:** blocking someone also takes them off the guest lists of my parties that aren't over, with the address, and nobody is told (`removeBlocked`). Unblocking doesn't put them back. Someone who blocks their host keeps the spot and can leave by themselves.
- **The server fixes are not live.** They go out with the deploy in `NEEDS-YOU.md`.
- The dev server for the emulator needs `CI=1` when it isn't started from a terminal, and then doesn't see changes until it is restarted.
- Summary with pictures: `SUMMARY.md`.

## 13 Release
- Branch: `renewal/13-release`.
- **New:** app icon, themed icon, splash and notification icon from the app's own door (`npm run brand`). Build profiles and versions in `eas.json`. `npm run release:build` and `release:check`. Terms and privacy at sign-up and in Settings. Draft web pages in `web/`: privacy, terms, deleting an account, child safety. Store texts, form answers and seven screenshots in `docs/release/`. A README. `NEEDS-YOU.md` is one list from here to a published app.
- **A release build ran on the emulator** (`Medium_Phone_API_34`, live settings, demo city through "Look around first"): first start, sign-up up to its last button, Settings, Home, Explore, map, party, requests, live, chats, links, location question. No crash, no error in the log, no development screen.
  - Size: the test `.apk` for two kinds of processor is 60.8 MB, the store's `.aab` for all four 63.9 MB. One phone would download about 22 MB of it (added up from the bundle, not measured in a store).
  - Cold start: 3.4 to 3.9 s right after installing, 1.2 to 2.4 s once Android has compiled the app. The first start after a reboot took 6 to 7 s. Expo Go took 2.6 to 3.3 s on the same emulator. Google counts more than 5 s as slow. An emulator says little about a phone.
  - A tap or a link puts the next page up in 0.1 to 0.25 s.
- **Found by using it, and fixed:** the map asked for its streets once and stayed empty after one failed request; it now asks again (tried with flight mode). "Use my location" could wait half a minute where the quick way knows nothing; after 8 s it asks the satellites (seen working). Parties without a limit still said "All ages".
- **Also checked:** `npm run check` passes. All three `eas.json` profiles are read correctly by Expo's tool. Store texts are within the limits.
- **Not checked:** a real phone, iOS, the live backend, a ping, an upload to a store, a build at Expo, the themed icon on a home screen. `npm run web:check` fails on purpose until the owner has filled the gaps.
- **Decisions:**
  - 18 and over instead of 13. Strangers meet in homes, and both stores ask far more for minors.
  - Android only asks for the approximate location, and Google needs no declaration for that. So "It's where I am now" can't set a pin there: it says so and asks for a tap on the map.
  - No cloud backup of the app's data. Storage permission only up to Android 9, where the camera needs it.
  - The `development` profile has no dev client: the package isn't installed, and Expo Go does the job.
  - Code shrinking (R8) stays off. It can break an app in ways only a real phone shows.
  - Category Social. The web pages need `public: web` in `firebase.json`; the neighbour's page keeps its address.
- **Building on this computer:** Android Studio's own Java is incomplete, the one in `Android Studio1` works. The Android tools for native code (NDK 27.1, CMake 3.22.1, build tools 36) were installed for this. The script keeps the native build in `~/.gradle/tipsy`, because Windows' limit of 260 characters stopped it inside the project. The first build takes over 20 minutes, the next ones 2 to 4. The `.aab` took 12.
- **Maps on the emulator** need `-gpu angle_indirect`. With `host` the map says it needs a connection, with `swiftshader_indirect` everything crawls.

## 14 Material look, explanations, games
- Branch: `renewal/14-material-and-games`, asked for directly by the owner, without a step file.
- **New:**
  - A third look, strict Material Design 3: own colors from Google's HCT, Material Symbols, Roboto, M3 buttons, fields, chips, segmented buttons, navigation bar, floating button, status tiles in place of doors, round map pins.
  - Pastel and neon calmer: white or black cards with hairlines, photo on top and words below, smaller headings, less glow, doors only where somebody asks, waits or is let in.
  - "i" buttons and `/guide`: what each of 12 features is for and whether it is needed. "Knock" now only means the optional rhythm.
  - Six live games (`APP.md`, "Party games"). `SEED_VERSION` is 18.
- **Found:** "knock" stood for asking, for a rhythm and for ringing. That is why it made no sense. The ask sheet began with the rhythm; it is now last and marked "Optional".
- **Decisions:**
  - `FEATURES.md` says never to reward drinking, and the owner asked for drinking games. So: points unless somebody chooses sips, any drink counts, passing is free, water every sixth round, no score of who drank how much.
  - One table per party, 14 seats: more faces don't fit around it, and it keeps the rules short.
  - The dealer's phone counts, as the host's phone does for the last song. The app shows nobody else's answer, but the dealer's phone receives them.
  - The plus floats only on Home and Profile in Material. On Explore it covered the map.
  - The rules were written without the Firebase rules agent: its tools don't exist on this computer. They are a tested prototype. Have someone review them before many strangers use the app.
- **Checked:** `npm run check` (types, lint, tests, demo city, security rules), and `npm run emulators:check`, where two accounts now play a game against the local rules and functions.
- **Found by that:** the seed for the local Firebase wrote `roundAt` as a number, so the rules refused the demo's tables. Fixed, and a test now refuses any date that isn't a timestamp.
- **Seen on the emulator** (`Medium_Phone_API_34`, demo): Material by day on Home, Explore, map, party, ask sheet, requests, chats, guide, settings, and by night on Home, live mode and the games; pastel by day and night, neon by night on Home, a party and Settings. Opening a table.
- **Not checked:** a real phone, two phones in one game, iOS, TalkBack by ear, the largest text, the real Firebase project, the hot phone's vibration in the hand, Material on the map picker, doors and sign screens.

## 14b The owner's second round
- Asked for after trying step 14 on the emulator: no doors on parties without a photo, a stronger title, a better bar and live mode, warm colors in Material, livelier movement, an audit of all looks. What was found and changed: `AUDIT-14.md`.
- **Decisions:** Material is now M3 Expressive in warm colors, no longer "like Google's own apps". Live mode and games are light for whoever chose "Day". The paints stay the same by night in Material too. House parties have the party sign, not the door, as their icon.

## 14c The rest of the audit, 2027-01-01
- The screens that were still open in `AUDIT-14.md`, looked at on the emulator (`Medium_Phone_API_34`, demo) in all three looks, each by day or by night. Five flaws fixed, listed there.
- **Decisions:** in Material the chosen part of a `SegmentedControl` is `brand`, as `DESIGN.md` says for what is chosen. The light on the door screen goes to 0.3, not 0.4: now that it is behind the words, they stay readable.
- **Checked:** `npm run check`.

## 14d Chats and profile, 2027-01-01
- The list of chats, a chat, my profile, someone else's and "Your parties" got the character of Home and live mode. What changed: `AUDIT-14.md`, the last rows. `SEED_VERSION` is 19.
- **Decisions:** the chats keep `SegmentedControl`, because it narrows a list; the profile has `PageTabs`. The top of the chats scrolls away, as on Home. One to three emoji alone are shown large, four or more stay in a bubble. Emoji are found by number (`src/utils/emoji.ts`), since not every engine knows `\p{Emoji}`.
- **Seen on the emulator** (`Medium_Phone_API_34`, demo): all three looks by day and by night. Not every screen in each: the list of chats wasn't seen in neon by day.
- **Checked:** `npm run check` (types, lint, tests, demo city, security rules). Backend code, rules and functions didn't change, so `npm run emulators:check` wasn't run.
- **Not checked:** a real phone, iOS, TalkBack by ear, the largest text on these screens.
- **Known:** a chat doesn't know the kind of its party, so without a photo it shows the general poster, in the party's colors. Twice, with the computer busy, a picture taken just after a chat opened showed its last message under the field. Ten openings after that, three of them under load, all ended at the last message, so it was taken for the moment of opening. If somebody sees it stay, look at `scrollToEnd` in `app/chat/[id].tsx`.

## 14e The app in a browser, the switcher, a game with two people, 2027-01-01
- Asked for by the owner, who wants it responsive first of all. How it works, how to run it and the open steps with their effort: `WEB.md`.
- **New:** the same code runs in a browser. Menu at the bottom, as a rail or as a sidebar; pages with columns where there is room; browser fields for dates; sheets in the middle of the window; the map in a closed-off frame; photos and videos prepared by the browser. `SegmentedControl` is one round shape with a sliding mark in all looks. New dependency: `@expo-google-fonts/roboto`, because a browser has no Roboto of its own.
- **Decisions:**
  - One project, not a second one in plain React: two would drift apart, and this one already is React.
  - Pages ask for the width they really have (`useFrame`), not the window's.
  - No notifications in the browser. They need keys and a service worker, and the party is on the phone.
  - The switcher is the same in Material, which replaces the decision in 14c about its shape.
- **Checked:** `npm run check`, `npm run emulators:check`, and a production web build (4.7 MB of code, 1.2 MB packed), opened in the browser.
- **Seen in the browser** (built-in Chromium, demo): look, welcome, home, explore with map and filters, chats with an open chat, profile, a party, live mode, games, new party and settings at 1440; home and a party at 900 and 390. Pastel mostly, Material by day and neon by night on a few.
- **Two people in one game** (local Firebase, browser and `Medium_Phone_API_34`): "Would you rather", sitting down, two rounds, the reveal with both answers, and the dealer leaving, so the other one deals. The games and the switcher on the emulator in all three looks.
- **Not checked:** sending photos and videos from the browser, dates typed by hand, sending with Enter, printing the neighbour's note, Firefox and Safari, a real phone's browser, and the pages in step W2.

## 14f The backend goes live, 2027-01-01
- The owner asked for it in the session and signed in themself. Order: indexes, functions, database rules, photo rules.
- **Live:** 27 indexes, all ready. 32 functions, all active on Node 22. The database rules and the photo rules, compared with this branch afterwards: the same.
- **Found:** billing was closed, so the old functions stood still and looked broken. They came back with it. Only the two that are replaced were deleted, after the new ones ran.
- **Permission:** Storage may read the database (`firebaserules.firestoreServiceAgent`), given by the owner. Without it nobody can open photos from parties and chats.
- **Open:** the repair of old data, which needs a secret key only the owner can make.
- **Checked on live, without an account:** the functions the app calls answer and refuse, a stranger can read nothing but whether a name is free, the five-minute job ran without an error, and the app in a browser asked the live database.
- Signed in, with two accounts: 14g.

## 14g Two accounts on the live project, 2027-01-01
- The owner made two accounts with made-up addresses (`@account1test`, `@account2test`). Both ran in one browser: `localhost` and `127.0.0.1` keep separate sign-ins.
- **Worked on live:** profiles and names; a private party with an address; asking for a spot; letting in; the address hidden before and shown after; group chat both ways; a photo in the chat, stored without the place it was taken and refused to a stranger without its key; friends; the bell at the door and "I'm coming down"; the party going live by itself; one round of "Would you rather"; blocking (off the list, address gone, chat closed, friendship ended, nobody told), unblocking; calling the party off. No warning or error in the log of the functions.
- **Found and fixed, each with a test unless noted:**
  - A browser may refuse to keep the screen on, and the door, the sign and Hot phone threw: `useAwake`.
  - "In a few seconds" for what just happened, when the server's clock runs ahead: `fromNow`.
  - "1 friends".
  - Dialogs in a browser could throw after opening, in Reanimated's own clean-up. They now use `dialog-in` in `web.css`. Seen in the browser, no test.
  - A host had no way to change or call off a party under way: the row "Edit the party".
  - After calling off, the host was left on "This one's closed" instead of the party.
- **As designed, good to know:** unblocking doesn't put someone back on the list, and the host can't let them in to that party again.
- **Not checked on live:** video, album, stories, polls, songs, key codes, sharing the cost, the thank-yous, deleting an account, notifications on a phone, the app on a phone against live.
- Left on live: the two accounts and the called-off party "App test, please ignore".

## 14h The review, and both faults the owner found, 2027-01-01
- **The dealer's button that kept turning.** A tap waited for the server's word, and on a weak signal that takes long. The phone already shows the next round, so the button is free as soon as it does (`useAction`, `until`). Answers count by round, so an old one can't count in the next.
- **The party without buttons.** The page knew the party but not whether you are on the list, and showed an empty bar. Every page that waits in silence now says "No signal" with "Try again" after a moment (`useSubscription`, `Waiting`).
- **Found and fixed, each with a test unless noted:**
  - Functions: whoever left, was removed or blocked stayed at the game's table, also as its dealer.
  - Web: "Your parties" and the page of a photo were empty. FlashList can't have a class in a browser.
  - Live mode: with people downstairs the host couldn't reach feed, wall or guests. Those cards now scroll in a place of their own.
  - Android: the bar behind "100%" stopped at 90%.
  - The "No signal" line lay over the back button. It pushes the page down now. Seen on the emulator, no test.
  - A double tap on "Next round" showed the answers of the round that had just begun.
  - "0 waiting" and "It starts now, you" while things load.
  - Notes, neighbours and invites told a stranger about "who asked". "You, In since 21:27".
  - A comment on a photo didn't go with Enter, or with the send key of a phone's keyboard.
  - "Optional", "Closed" and two more signs sat too high beside their text. Seen, no test.
- **Checked:** `npm run check`, `npm run emulators:check` (new in it: a second game right after the first, and a dealer who leaves the party).
- **Seen on the emulator** (`alexp`, local Firebase): nearly every page in neon by night; the main ones in pastel and Material by day and night, and neon by day; a new party up to "Publish", signing out and in; three rounds of a game with the signal cut.
- **Seen in the browser** (`sofia.laz`, local Firebase): every main page at 1440, 900 and 390 by a script that looks for empty pages and things that stick out, most of them by eye at 1440. Tab, Enter and Escape on a photo, its menu and the large view. Signing in, a comment and a chat message with the keyboard only. A photo sent to the album: 1600 pixels wide, a small one beside it, and no location left in either. A day and an hour typed by hand.
- **Not checked:** sending a video from the browser, Firefox and Safari, a real phone, iOS, the live project.
- **Uploaded afterwards, when the owner asked for it:** the functions, nothing else. All 32 were updated, none added or deleted. On live they are active, refuse a stranger, and the log has no errors. The fix itself was played on local Firebase, not on live.
- **Known, left:** a co-host who deletes their account while dealing leaves the table for up to 10 minutes. The date picker's colours (`HANDOFF.md`).

## 15 Simple, and always clear what to do, 2027-01-02
Branch `renewal/14-material-and-games`. Findings one by one: `AUDIT-15.md`. Every screen and message of a party, for both sides, with pictures: `docs/PARTY-GUIDE.md`.
- **The way to a party in four stops** on every party's page, for hosts **What now?**, and on Home **Right now**. One place decides the next step: `src/utils/journey.ts`.
- **Downstairs:** a bar on top of every page with **I'll get it**. News drops in while the app is open, in a browser too.
- **Keep it simple:** a host switches off photos, games, the bell and the knock (`event.off`). The rules refuse photos where the wall is off.
- **Making a party:** Needed or Optional on every field, the three address choices with what guests see and when, how each way in works, why there are no jobs at paid parties.
- **Codes** with a QR code, friends with one tap, and a copy where a browser can't share.
- **Short videos:** a party's wall one by one (`/event/[id]/clips`) and "Swipe parties" (`/clips`).
- **Intro** with moving photos, three steps and the demo city by name. **Bottom bar** with five places. **See all** where lists were endless.
- **Decisions, made without asking:**
  - Jobs stay out of paid parties. Who pays shouldn't have to work, and the form says so now.
  - The knock stayed at first, folded and "just for fun". The owner then had it taken out, see below.
  - In the words there are codes, addresses and "The address opens at 13:00". No keys and no key hours. The code keeps its names.
  - A host counts as being there and is never asked to check in.
  - Nothing is switched off by itself: a new party has everything, and one tap removes it all.
  - No video recording of its own: the phone's camera does it, as before.
  - "Swipe parties" leaves out parties you host yourself.
- **The rules and their limit:** a new party is one write of up to six documents, and they share 1000 expressions. The fullest party had no room left once something was switched off. The rules now compare whole maps instead of field by field. Before adding a check to a new party, look at the two tests about the limit in `firebase/tests/rules.test.mjs`.
- **Checked:** types, lint, all app tests, demo city, all 232 rules tests, `emulators:check` with a new step that publishes the fullest party with things switched off. In a browser at 390, 900 and 1440 wide, in all three looks. On the Android emulator, in neon: Home, a party, I'm downstairs, live mode as guest and host, the door, codes, requests, extras, swiping, the first step of a new party.
- **Not checked:** a real phone, pings from the server to a phone (they need the keys in `NEEDS-YOU.md`, part 2), and iOS.
- **After that, the owner's word:** the rules and functions are live. **Host** is a large circle with a shadow that stands out of the bar, in all three looks, also Material, and in a browser's side menu (`HostButton.tsx`). The earlier wish for no floating plus is replaced by this one. The bar's sizes are in points (`BAR`), because a phone's rem is smaller than a browser's.
- **The knock is out, the owner's word (2027-01-02):** the rhythm with a request, its dots, its button for the host, its page in the guide, its switch under Extras and the fist icon. **"I'm downstairs" works as before:** the host feels two plain taps, twice. The door that opens once after a yes stays, without a rhythm. `SEED_VERSION` is 22.
  - The rules and functions stay as they are, so nothing has to be uploaded and older copies of the app keep working. The rules ask for a `knock` in every ring, so the app writes `null`. At the next upload `validKnock` and `"knock"` in `off` may go, once nobody uses an older app.
  - Old data is read past: a stored rhythm, and a party that had "knock" switched off.
  - **Checked:** types, lint, all tests, demo city, rules tests, `emulators:check` (run alone: beside a dev server and an emulator it runs into time-outs). In a browser and on the Android emulator: asking, the yes, the host's requests, ringing downstairs and being fetched. The guide's pictures are new. **Not checked:** how the two taps feel on a real phone.

## 16 People meet through the app, 2027-01-02
Branch `renewal/16-new-changes`, from `35bd268`. Asked for: a full check, better colours, and reasons for people at a party to talk to each other. The checklist is `ROUND-16.md`, the why is `WHY-TIPSY.md` (with sources), the findings are `AUDIT-16.md`.
- **Meet people** (`/event/[id]/meet`): sent to somebody with a small thing to do, nine squares to find people for, one-minute duels. Every two who do it light a window in the party's house. A board for tonight, and a list of who I met for a week.
- **What guests say about a host**, in place of stars that nothing on live ever wrote. And for hosts: to how many parties somebody who asks really came.
- **Colours** of all three looks, **motion** for good moments, **34 findings** of the audit: 33 fixed, one left with its reason.
- **Decisions, made without asking:**
  - Meeting people is one page with three ways, not three features: one switch, one explanation, one count.
  - Who I am and who I'd like to meet is asked, with "I'd rather not say", and never shown to anybody, the host included.
  - A light counts once for each two people and each way. Ten duels with a friend are one light.
  - Nobody is told that they were skipped, and nothing calls people back into the game: no notifications, no streaks, nothing to lose. It should be fun tonight, not a habit that hurts.
  - **Reviews: yes, for hosts.** Whose home is this? is a guest's first question. One question, no stars. **No ranking of guests:** a number on a person who came to have fun makes them stay home. Hosts only see who shows up.
  - **No public kind words either:** whoever has none looks bad. The private thank-you already does this.
  - **A host can't switch reviews off.** Everything else new can be. A host who could, would after a bad night.
  - **Checking who somebody is** needs a paid provider and identity documents. Not built, see `NEEDS-YOU.md`.
  - No sound: no library for it is installed, and a party is loud already.
  - Stories can't name an invite-only party anymore, and friends from before the party can't review its host.
  - Words for meeting people and reviews are in `src/copy/meet.en.ts` and `reviews.en.ts`, which are part of `copy`. `en.ts` had over 2000 lines.
- **Live since 2027-01-02, about 09:00**, with the owner's word, from this branch: one new index (28 ready), 34 functions (new: `meet`, `reviewParty`), the rules. Compared afterwards: the live rules are this branch's, word for word. Before the upload they were those of `renewal/14-material-and-games`, which is the copy to go back to. Checked as a stranger: every collection refuses, both new functions ask for a sign-in, no errors in the logs. Not checked: two accounts meeting on live.
- **Android app registered with Firebase** (`app.tipsy.mobile`), `google-services.json` is in the project. The key for notifications is at Expo since 2027-01-02. No notification was sent to a real phone yet.
- **`E_REGISTRATION_FAILED` on the owner's phone (2027-01-02):** `expo-notifications` 0.32.17 keeps a failed answer from Google until the app is closed, so "Tap to try again" asked nobody. `readToken` now asks the phone itself, three times, and Settings shows Google's own reason. Version 5 gets a real address on the emulator, so key and project are right; why the phone was refused the first time is not known. Not in a phone build yet: needs version 6. Not tried on a device.
- **A version for testers**, 1.0.0 (3), built by Expo from `d14f957`. On the emulator it installs, starts, connects to Firebase and opens the welcome page and the demo city, without a crash. Nobody signed in with it yet. It opens slowly on a busy emulator, but fast on the owner's phone (said on 2027-01-02).
- The two indexes that were only live are in `firestore.indexes.json` now. Without them no upload works without somebody at the keyboard: the tool asks whether to delete them.
- **Checked:** types, lint, demo city, all rules and functions tests, and all 396 app tests. In the last full `npm run check` five test files ran out of time, because the stuck emulator took a third of the computer. Run alone right after, all five passed. The full run before it passed all of them. `npm run emulators:check`, now 16 steps: two new ones let two accounts meet, light a window, turn down a duel, review a party and see who shows up, all through the app's live code. On the web at 390, 900 and 1440, the three looks, day and night. The Android bundle builds (`expo export --platform android`).
- **Checked again after that** (`c81add6`): a full `npm run check` found a bug in duels, `AUDIT-16.md`, server 17. Fixed, then `npm run check` passed in one go and so did all 16 steps of `npm run emulators:check`. Run that one alone: on a full computer its steps wait too long and fail.
- **Android, the morning after:** every new screen on the emulator, in three looks. Six findings, all fixed: `AUDIT-16.md`, last part. The biggest: the new motion never stopped and kept the phone drawing all night. Now it moves when you come, then rests. And the demo city wrote itself to the phone every second while a game was on, which may be what hung the emulator that night.
- **Checked:** the last `npm run check` passed in one go, 400 tests and all rules.
- **After the owner's first try, 2027-01-02:**
  - **The side menu did nothing from Home.** Its links were `dismissTo`, which does nothing between two tabs (`WEB.md`, "Traps"). Broken in every wide window since the menu exists; no test pressed it. One does now.
  - **Welcome, sign-in, sign-up and the first look page** were the phone's page pulled wide. Now the night stands beside the form, as in other apps (`src/components/auth/`). The steps for new people on Home stand side by side, and the line about the place no longer stretches.
  - In Material the symbol on small filled buttons was nearly invisible ("Got a code?").
  - **Messages arrived on Android, notifications didn't:** neither test account had a phone registered (`users/{id}/private/push` didn't exist), so the server had nobody to send to. The app offered notifications only after asking for a spot or publishing a party, never to somebody who only writes. Now Chats offers it once (`ChatPingOffer`). And when the phone allows it but registering fails, Settings says so, with the reason and a tap to try again; until now that failed in silence.
  - **Checked:** 15 pages at 1900 wide for covered buttons and by eye, signing in at 390, 720, 1280 and 1900. On the Android emulator, in the finished version: the first pages, and in Chats the question, Android's own, "Allow", and it is gone. `npm run check` passed in one go, 406 tests and all rules. The first time the new menu test ran out of time on a busy computer, so it is two tests now.
  - **A new version for testers**, 1.0.0 (5), built by Expo from `9e39548`. `release:check` finds nothing wrong in it. The number 4 was lost on an upload that broke off. Nothing needs a Firebase upload.
  - **Not checked:** a notification on a real phone. It needs the phone to be registered first.
- **Decision:** nothing in the app moves without an end. What loads and what waits at the door are the exceptions, and both are short.
- **Not checked:**
  - How smooth the new motion is on a slow phone. It only turns and stretches, on the phone's own drawing thread, rests after 8 to 27 seconds, and stands still for who asked for less motion. "You're in" wasn't seen with its paper on Android: the emulator had already shown it once. The same paper was seen at "You met Grace!".
  - A real phone, iOS, two people really playing at a party.
