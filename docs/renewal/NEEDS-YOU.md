# Things only you can do

Steps add items here with exact instructions.

## Urgent: put the backend live (steps 06 to 10)
Until you do this, the live project most likely still has the holes P0-1 to P0-6 from `ISSUES.md`: hidden addresses can be calculated, private photos opened and replaced, chats entered by strangers. The fixes are written and tested on local emulators only. The live project was never touched.

**You said on 2026-12-30 that only testers use the app.** Until all of this is done, don't publish a party at a real home address. If other people start using it first, close the app: see "Closing the app" below.

Do these in order, in PowerShell, in the project folder, on the branch `renewal/10-backend` or a later one. **This comes before any new app version:** the app now offers blocking and deleting an account everywhere, and both need these functions. One deploy covers all steps so far. Plan an hour in which testers don't use the app.

1. **Look first.** In the Firebase console (project `tipsyreact`), open Firestore Database, Rules, and Storage, Rules. Save a copy of both texts, so you can go back. Under Firestore Database, Indexes, note any index that is not in `firebase/firestore.indexes.json`.
2. **Blaze plan.** Cloud Functions need it. It has a free allowance but asks for a card. Set a budget alert. Without functions the new app can't approve guests on live, so don't go on without it.
3. **Install the Firebase tool and sign in.** This is the version used for the tests:
   ```powershell
   npm i -g firebase-tools@13.35.1
   ```
   ```powershell
   firebase login
   ```
4. **Indexes first.** They are harmless, and both the functions and the app ask for them:
   ```powershell
   firebase deploy --only firestore:indexes --project tipsyreact
   ```
   If it asks to delete indexes that are not in the file, answer no. Wait until every index in the console says "Enabled".
5. **Functions:**
   ```powershell
   npm run deploy:functions
   ```
   It asks whether to delete `onRequestCreated` and `onRequestDecided`. Answer yes: `onRequestWritten` and `decideRequest` replace them, and leaving them would count and notify twice. The functions now ask for Node 22, because Google switched Node 20 off on 2026-10-31.
6. **Rules:**
   ```powershell
   npm run deploy:rules
   ```
   - If it asks to let Storage rules read Firestore, answer yes. Without that nobody can open photos from parties and chats.
   - It sends the indexes again. If it asks to delete any, answer no.
7. **Give every tester the new app version**, and have them remove the old one. What the old one does after step 6 is in the table below.
8. **Repair the old data, once, when no old version is in use.** An old version can still publish parties whose address can be calculated, and the rules can't see the difference.
   - In the console, Project settings, Service accounts, press "Generate new private key". Save the file **outside** the project folder. It opens everything in the project: never send or commit it.
   - Put your own path in the first command. The third only reports and changes nothing:
   ```powershell
   $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\path\to\the-key.json"
   ```
   ```powershell
   npm run functions:build
   ```
   ```powershell
   node firebase/repair.mjs tipsyreact
   ```
   - If the numbers look plausible, let it write:
   ```powershell
   node firebase/repair.mjs tipsyreact --write
   ```
   - Since step 10 it also makes people findable by name (until then search finds only new profiles) and removes push tokens and positions from public profiles. Running it again changes nothing that is already right.
   - It lists names used twice, direct chats with the wrong people in them and unreadable documents, but never changes those. Look at each one yourself.
   - Afterwards delete the key file, and the key itself under "Manage service account permissions".
9. **Try it on live with two accounts:** ask for a spot, approve it, see the address, send a photo in the chat, block each other, and delete the second account.

**Old app versions after step 6.** From comparing the old code with the new rules; no old version was run against them.

| Still works | Breaks |
|---|---|
| Signing in, lists, chat, photos, asking to join a party without an age limit, publishing a party (with the old, unsafe map point) | Signing up, approving and passing on guests, voting in polls, searching people, asking to join with an age limit, seeing the guest list before you are in |

**Going back:** paste the saved rules into the console and press Publish. That reopens the holes.

**Closing the app.** In Firestore Database, Rules, publish this. The app stops working for everyone until you put other rules there; photo links that were already shared keep working:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```
Then the same in Storage, Rules:
```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

## From feature 08, Lift Note
Publish the neighbour's page, after the backend is live. It is free and holds nothing about anyone.
1. `npx firebase deploy --only hosting --project tipsyreact`
2. Put the address it prints into `.env` and into the build as `EXPO_PUBLIC_NEIGHBOUR_URL`. Until then "Print" is off and the preview in the app works.
3. Print one note and scan it with a phone that doesn't have Tipsy.

## From step 10
Nothing here blocks step 11. Both make it harder to flood strangers with made-up accounts (P2-47).
1. **App Check** (only your app may talk to the backend). It needs a real build, not Expo Go, and a native library, so ask for it when there is one. Don't press "Enforce" in the console before: it would lock everybody out.
2. **Checked email addresses.** Decide whether somebody must confirm their email before asking to join. It keeps fake accounts away and costs some sign-ups. Say so in a new session and Claude builds it.

## From step 08
**Optional: the password reset email.** It works as it is, in English and from a Firebase address. To change the text or the sender: Firebase console, Authentication, Templates, "Password reset".

## Also from step 06
1. **Nobody checks birthdays.** The app asks once and says so. If you host 18+ parties for strangers, ask a lawyer whether that is enough.
2. **Maps** now come from OpenFreeMap: free and without a key, but without a promised uptime. The CARTO key is no longer needed.
3. **Old photo files** of deleted posts stay in Storage. If that matters, look through `media/` and `stories/` in the console. New deletions remove the file.

## From step 01
1. **Approve CodeGraph.** Start a new session in this project and approve the `codegraph` MCP server if asked. It stays off until you do.
2. **Update Node: now blocking.** See "From step 05".
3. **Turn off unrelated plugins** (Unity, Spanner, and the two Kotlin ones). They come from your claude.ai account, and no way to switch them off for this project alone was confirmed. Turn them off in the Claude app's plugin settings if you don't need them elsewhere. Their descriptions cost tokens in every session.
4. **Optional: sign in to the Expo and Firebase tools.** Both plugins include an MCP server that may ask for a login. The skills work without it. Signing in to Firebase gives Claude access to your live project, so leave it until a step needs it.

## From feature 03, The Knock
- **Feel it on a real phone.** An emulator can't show how strong a knock is. Expo Go is enough: open "Fifth Floor, No Lift" for the yes, and Settings, Design gallery, "Knock" for the rest. If it is too soft or too hard, say so in a new session: it is one line in `src/utils/haptics.ts`.

## From step 05
1. **Update Node** from 20.11.0 to 22 LTS, 22.13 or newer (https://nodejs.org, "LTS" installer, then open a new terminal and run `npm run setup`). The app stays on Expo SDK 54 until then: the dev server of SDK 55 needs Node 20.12 and crashes on 20.11, and SDK 58, the newest, needs 22.13. Nothing else waits for it, but each month makes the jump bigger, and Expo Go in the stores only runs recent versions.
2. **Then ask Claude for the upgrade**, in a new session: "Upgrade Expo from SDK 54 to the newest, following the notes in `docs/renewal/PROGRESS.md`, step 05." The notes list what will break.

## From step 03
Nothing here blocks the next steps. Each feature works without it, with the free way named below. Prices and plans were read on 2026-12-29.

1. **Look at `FEATURES.md`** and delete or reorder features there and in the `PROGRESS.md` checklist if you disagree. This is the cheapest moment to change your mind.
2. **Real push notifications** (features 01, 04, 08). Expo Go on Android can't receive them. You need:
   - a development build: `npx eas-cli login`, then `npx eas-cli build --profile development --platform android` (free Expo account; the project id is already in `app.json`);
   - Firebase credentials for Android: in the Firebase console add an Android app with the id `app.tipsy.mobile`, download `google-services.json`, and create a service account key under Project settings, Service accounts. Run `npx eas-cli credentials`, choose Android, then the push key, and upload it there. Never commit the key;
   - for iPhone, a paid Apple developer account. Skip it if you only test on Android.
   - **Then try two things** that Expo Go can't show: ask for a spot on one phone and approve on another ("You're in" should arrive), and close Tipsy completely before tapping the ping (it should open that party, not Home).
   - **Free way:** reminders set on the phone itself, the inbox, and one phone upstairs with live mode open.
3. **Blaze plan on Firebase:** now needed for approvals on live. See "Urgent", point 2.
4. **Publish one web page** (feature 08, later also invite links). It uses Firebase Hosting, which has a free plan. The page and the exact command come with step 11; don't run it before. **Free way:** the preview inside the app, and codes that people type.
