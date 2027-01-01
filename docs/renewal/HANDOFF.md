# Handoff: three looks, live games, and the app in a browser (2027-01-01)

**New session? Read this file, then `RULES.md`. Branch: `renewal/14-material-and-games`.**
The owner switches Claude accounts when credits run out, so this file is kept current after every piece.

## What the owner asked for, in short
1. Desktop shortcuts for Claude and Android Studio.
2. A third appearance: **strict Material Design 3**, professional, free to differ from the other two. No painted icons and no doors there.
3. Better colours for pastel and neon, "a bit more like other apps", above all cards.
4. An "i" that explains knocks and the other features: what it is, what it is for, is it mandatory.
5. New games for the live party (drinking games, truth or dare), interactive in the app.
6. Fix what looks off in the app itself: "I like the idea but the execution is weird".
7. This handoff, also for when the limits run out.

## Second round, asked for on 2027-01-01 after the owner tried it
In the owner's words, in short:
- [x] Material: no door on a party without a photo. Now posters.
- [x] Home: the title stands out.
- [x] Live mode: tabs, layout, not black.
- [x] Bottom bar with "oomf", no floating plus.
- [x] Warm party colors in Material, no blues.
- [x] Motion: springs instead of fades.
- [x] Audit of the whole app: every screen looked at. One wish is left under "Open" in `AUDIT-14.md`.
- [x] Chats and profile with the character of Home and live mode: `PROGRESS.md`, "14d".

Checked: types, lint, all tests, demo city and security rules pass. Backend code, rules and functions didn't change in this round, so `npm run emulators:check` wasn't run again. The last pass over the audit changed five small things and `npm run check` passed again. Looked at on the emulator: see `AUDIT-14.md`. Not seen by eye: the light behind "You're in", and how the springs feel on a real phone.

## Third round, asked for on 2027-01-01
- [x] The app runs in a browser and uses the width: menu at the side, map beside the list, chats beside the chat. All about it, **with a step list and the effort for each step**: `WEB.md`.
- [x] The switcher (Day, Night, Auto and everywhere else) is one round shape with a sliding mark.
- [x] One game with two people, on local Firebase: one in the browser, one on the emulator. Table, sitting down, two rounds, both answers, and the dealer leaving. It worked on both sides.

Checked and not checked: `PROGRESS.md`, "14e".

**The owner's computer is slow.** Never run two emulators: browser and one emulator (`WEB.md`, "Two people, one computer").

## Status of the first round
All seven are DONE. What was built, seen and decided: `PROGRESS.md`, "14 Material look, explanations, games". The three looks: `DESIGN.md`. The games: `APP.md`, and where each case is: `DEMO.md`.

Checked on 2027-01-01, by running them: `npm run check`, and `npm run emulators:check` (the live backend code against local Firebase, with a game played by two accounts). Looked at on the emulator: see `PROGRESS.md`.

## Not checked
- Two real phones in one game. Browser and emulator did it.
- On the real Firebase project: video, album, stories, polls, songs, key codes, deleting an account, and a phone. Two accounts did the rest in a browser (`PROGRESS.md`, "14g"). Its indexes, functions and rules are those of this branch since 2027-01-01 ("14f"); nothing has changed in them since. The repair of old data is open (`NEEDS-YOU.md`, part 3).
- The last edits after the pictures: only the gallery's switch for Material and two unused imports.
- A real phone, iOS, TalkBack by ear, the largest text on the new screens.
- In Material: the offer for friends (`NameKey`).

## Good next steps, smallest first
0. If the owner has credits to spare: the review with ultracode, prompt at the end of this file.
1. Step W2 in `WEB.md`: the pages nobody has looked at in a wide window yet.
2. Steps W3 to W5 in `WEB.md`, one per session.
3. The filled part of an answer bar in the games is very faint in Material by day.
4. More cards: `src/copy/decks.en.ts`. Keep them fit for people who met an hour ago.

## How to run it
```powershell
$env:EXPO_PUBLIC_USE_DEMO = "1"; npx expo start --offline
```
Emulator: `emulator.exe -avd Medium_Phone_API_34 -gpu angle_indirect` (the map needs that `-gpu`), then `adb reverse tcp:8081 tcp:8081`. Open a screen with `exp://127.0.0.1:8081/--/event/e_host_live/games`. With `CI=1` the server doesn't see changes: restart it. The first bundle takes about half a minute.

`npm run check` before every commit. It needs Java 11+ for the rules: put `C:\Program Files\Android\Android Studio1\jbr\bin` first on PATH.

## Traps
- Every link opened with `adb` adds a screen to the stack, and after about ten the app lags. For a round of screenshots, `am force-stop host.exp.exponent` in between, and count the taps in `event/new`: one too many publishes the party.
- If `adb devices` hangs, the shared server is stuck. Without stopping it: `adb -P 5038 start-server`, then `-P 5038` on every command.
- Android forgets the corners of a view that only gets its background later. Mount the coloured view instead (see `NavigationBar` in `TabBar.tsx`).
- To switch looks on the emulator open `/--/settings`: `/--/look` only exists on a phone that hasn't chosen yet. Wait about 4 seconds after each link, or the picture shows the page before. Don't take pictures while `npm run check` runs: the app lags, and the emulator went down once.
- Don't run `npx prettier`: the project doesn't have it and the command waits for an answer.
- The plugin's agent `firebase:firestore-rules-author` can't start here. Use the skill `firebase:firestore-rules-creation` and the rules tests.
- Never deploy unless the owner asks for it in that session, never touch `master`. Since the backend is live, a change to rules, indexes or functions here reaches nobody until it is uploaded: say so in the handoff.

## Prompt for the next session, also on another account
```text
Run git fetch, check out renewal/14-material-and-games, and read docs/renewal/HANDOFF.md, docs/renewal/RULES.md and docs/renewal/WEB.md. Then do the first "Good next step" that isn't done and only that one. Check it in the browser at 1440, 900 and 390 wide, and on the emulator if a phone page changed, update the handoff, commit and push to that branch. Be economical: my weekly limit is small.
```

## Prompt for the review, effort xhigh
```text
ultracode: run git fetch, check out renewal/14-material-and-games, and read docs/renewal/HANDOFF.md, docs/renewal/RULES.md, docs/renewal/WEB.md and docs/renewal/NEEDS-YOU.md. The backend is live since 2027-01-01, so problems in the rules and functions come first. Review everything changed since commit 72b7e60 in this order: 1) firebase/firestore.rules, firebase/storage.rules and firebase/functions, above all the games; 2) what the app sends and reads through src/services; 3) the web version: pages at 1440, 900 and 390 wide, photos, dates, keyboard; 4) the rest. Confirm each problem by running it before you fix it, and add a test for each fix. Run npm run check and npm run emulators:check. Do not deploy, do not touch the live project or master. Write in the handoff which fixes still have to be uploaded to Firebase, then commit and push to that branch. My computer is slow: never run two Android emulators.
```
