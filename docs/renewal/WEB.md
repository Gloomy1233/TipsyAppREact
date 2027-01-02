# Tipsy in the browser

The same React code runs on phones and in the browser. There is no second project: a page that changes, changes in both. What only a browser needs is in files ending in `.web.ts(x)`.

## Step by step, with the effort to use

One step per session. Set the effort, then paste the line from "Lines to paste". **Ultracode is not needed for any of them.** It starts many agents at once and would use up a small weekly limit, and these steps are mostly looking at pages and fixing them one by one, which agents can't share.

| Step | What you get | Effort | Ultracode | State |
|---|---|---|---|---|
| W1 Base | App runs in the browser, menu at the side, main pages use the width, new switcher, a game with browser and phone | high | no | **done** |
| W2 Other pages | Requests, create a party, friends, other profiles, stories, photos, album and notes checked at three widths | medium | no | **done** |
| W3 Photos, video, dates | Sending and seeing them in the browser, on local Firebase | medium | no | photos and dates **done**, video open |
| W4 Keyboard and other browsers | The main things work with Tab, Enter and Escape ("14h"). Open: every page, Firefox, Edge, and Safari on an iPhone | medium | no | open |
| W5 Speed | Smaller first download: pages loaded when opened | high | no | open |
| W6 Online | Its own address. Needs you: the live backend first (`NEEDS-YOU.md`, part 3) | medium | no | open |

- **low:** a text, a color, more game cards.
- **medium:** the normal choice here.
- **high:** when something breaks in a way nobody understands, or many files hang together.
- **xhigh and ultracode:** only for step 12 of the renewal, the final review of everything.

### Lines to paste
```text
Run git fetch, check out renewal/14-material-and-games, and read docs/renewal/HANDOFF.md, docs/renewal/RULES.md and docs/renewal/WEB.md. Then do the first open step in WEB.md and only that one. Check it in the browser at 1440, 900 and 390 wide, and on the emulator if a phone page changed. Update WEB.md and the handoff, commit and push to that branch. Be economical: my weekly limit is small.
```

## Run it

Only in the browser, with the demo city:
```powershell
$env:EXPO_PUBLIC_USE_DEMO = "1"; npx expo start --offline
```
Then open http://localhost:8081. The first time takes about a minute.

### Two people, one computer

One person in the browser, one on the emulator. Both use the same server, so this is much lighter than two emulators.

1. Local Firebase, in its own window. Ready after a minute or two:
   ```powershell
   $env:Path = "C:\Program Files\Android\Android Studio1\jbr\bin;$env:Path"; npm run emulators
   ```
2. The app, in a **new** window, so that the demo setting isn't still on:
   ```powershell
   $env:EXPO_PUBLIC_EMULATOR_HOST = "127.0.0.1"; npx expo start --offline
   ```
3. Let the phone reach both:
   ```powershell
   8081, 9099, 8080, 9199, 5001 | ForEach-Object { & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse "tcp:$_" "tcp:$_" }
   ```
4. Browser: sign in as `alexp@tipsy.demo`. Phone: `sofia.laz@tipsy.demo`. The password is in `APP.md`, "Checks".
5. Both open the party that is live, then Games: `/event/e_host_live/games`.

What is written there is gone when the emulators stop.

## How a page gets its width

| Page is | Menu | Example |
|---|---|---|
| under 768 | bar at the bottom, as on a phone | phone, half a window |
| 768 to 1179 | narrow rail with icons | tablet |
| 1180 and more | sidebar with names | laptop |

- **Ask `useFrame()`** (`src/hooks/useFrame.tsx`), never `useWindowDimensions`: it gives the width the page really has, without the menu. `useNav()` says which menu there is, `useCards()` how many cards fit in a row.
- `src/components/shell/Page.tsx` holds each route's largest width (`ROOM`, 720 if it isn't listed). A new page is fine without doing anything, and gets a line there when it can use more.
- From 860 (`TWO_COLUMNS`) two things stand side by side: map and list, chats and the open chat, a party and its facts.
- Live mode, games, sign, stories and the slip-out page fill the window without the menu (`ALONE`).
- **Signing in** has its own rule, `useWayIn()`: under 600 as on a phone, from 600 one column in the middle, from 860 the night (`NightSide`) on the left and the form on the right. Every step is an `AuthPage`, which puts the button right under the fields when the window is large.
- `Sheet` and `Dialog` are in the middle of the window from 768 on.

## Traps
- **`dismissTo` between two tabs does nothing**, without an error: a tab bar can't go "back to". The side menu uses it only from pages on top of the tabs. `tests/flows/wide.test.tsx` presses every place from every other.
- After adding the first `.web.ts` beside an existing file, restart the server. It keeps the old choice.
- A native module without a browser version crashes the page that loads it. Give the file that uses it a `.web.ts` (see `notifications.web.ts`).
- **FlashList never gets a `className`.** In a browser the whole list disappears. It fills its box by itself; `tests/unit/classes.test.ts` keeps watch.
- The other way round, for Android: a width in percent leaves out the padding of the box there. Put the bar in an `absolute inset-0` of its own.
- Variables for corners need `px` in a browser, and animated components need `cssInterop` for classes. Both are done in `src/theme/`.
- The map's streets stay away while the browser tab is hidden. That is the browser saving power, not a fault.
- `firebase.json` publishes the folder `web/` (privacy, terms, the neighbour's page) and blocks nearly all scripts there. The app needs its own hosting target, not that one.

## On purpose
- No notifications in the browser, so the settings don't show their switches there.
- The app is drawn in the browser, not on a server: everything is behind the sign-in, so search engines have nothing to find.
