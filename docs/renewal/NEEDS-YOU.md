# From this branch to a published app

Only you can do these. Go from top to bottom: each part needs the one before. Tick as you go. Commands are for PowerShell in the project folder, on the branch `renewal/14-material-and-games`.

**Until part 3 is done, no party at a real home address.** The live project most likely still has the holes P0-1 to P0-6 of `ISSUES.md`: hidden addresses can be calculated, private photos opened, chats entered by strangers. The fixes are written and tested on local emulators only. You said on 2026-12-30 that only testers use the app. If others start using it first, close it: "Closing the app", at the end.

## 1. Decide and get accounts
- [ ] **18 and over.** Step 13 raised the lowest age from 13 to 18, because strangers meet in homes, and because both stores ask much more of apps for minors. The lowest limit a host can set is 18 too. If you disagree, change `MIN_AGE` in `src/utils/age.ts`, the same number in `firebase/firestore.rules`, and the web pages, before you go on.
- [ ] **Google Play developer account**: https://play.google.com/console. It costs a fee once and checks who you are, which can take days, so start here. A new **personal** account must first run a closed test with **12 testers for 14 days in a row**. An organization's account doesn't.
- [ ] **Expo account** (free): https://expo.dev. The project already has its id in `app.json`; sign in with the account that owns it.
- [ ] **Blaze plan** for the Firebase project `tipsyreact`. Cloud Functions need it. It has a free allowance but asks for a card. Set a budget alert. Without functions nobody can be let in.
  - **Blocked here since 2027-01-01:** the project hangs on a billing account that Google has closed. Until that is opened again, or another one is linked, no function can be uploaded, the old ones don't run and photos can't be stored: https://console.cloud.google.com/billing/linkedaccount?project=tipsyreact
- [ ] **An email address for the public**, for the store page and the legal pages. Not your private one.

## 2. Keys, for notifications
Without this part everything works except pings from the server.
- [ ] Firebase console, Project settings, General, "Add app", Android, id `app.tipsy.mobile`. Download `google-services.json` into the project folder. The build finds it by itself. It holds no secret and may be committed.
- [ ] Project settings, Service accounts, "Generate new private key". Save it **outside** the project folder. This one is secret: never commit or send it.
- [ ] Hand that key to Expo: run this, choose Android, `production`, "Google Service Account", then the key for push notifications (FCM V1), and give it the file.
  ```powershell
  npx eas-cli login
  ```
  ```powershell
  npx eas-cli credentials
  ```
- [ ] Then delete the file on your computer. **Leave the key itself alive in the console**: Expo sends every ping with it.

## 3. Put the backend live
**Looked at on 2027-01-01, nothing changed:**
- The seven settings in `src/services/firebase/config.ts` are those of the web app `TipsyWeb`. Nothing to enter.
- The live rules are word for word those on `master`: `git show master:firebase/firestore.rules` is the copy to go back to.
- 11 old functions are there (Node 20). Nine have no trigger and the state "unknown". If that stays after billing works again, delete them before uploading: Firebase refuses to turn them into database functions.
- Live has 12 indexes, 15 are missing. Two are only on live (`events` by `isFeatured`, and by `location.approx.latitude`).
- `firebase deploy --only functions --dry-run` passes. It doesn't notice that billing is closed.

**This comes before any new app version:** the app offers blocking and deleting an account everywhere, and both need these functions. Plan an hour in which testers don't use the app.

- [ ] **Look first.** In the Firebase console, open Firestore Database, Rules, and Storage, Rules. Save a copy of both texts, so you can go back. Under Indexes, note any index that is not in `firebase/firestore.indexes.json`.
- [ ] **The Firebase tool**, in the version used for the tests:
  ```powershell
  npm i -g firebase-tools@13.35.1
  ```
  ```powershell
  firebase login
  ```
- [ ] **Indexes.** They are harmless, and both the functions and the app ask for them. If it asks to delete indexes that are not in the file, answer no. Wait until every index in the console says "Enabled".
  ```powershell
  firebase deploy --only firestore:indexes --project tipsyreact
  ```
- [ ] **Functions.** It asks whether to delete `onRequestCreated` and `onRequestDecided`. Answer yes: `onRequestWritten` and `decideRequest` replace them, and leaving them would count and notify twice.
  ```powershell
  npm run deploy:functions
  ```
- [ ] **Rules.** If it asks to let Storage rules read Firestore, answer yes: without that nobody can open photos from parties and chats. If it asks to delete indexes, answer no.
  ```powershell
  npm run deploy:rules
  ```
- [ ] **Web pages.** Privacy policy, terms, deleting an account, child safety and the neighbour's page are drafts in `web/`. **Have a lawyer look at the privacy policy and the terms.** Then replace everything in [SQUARE BRACKETS]. This lists what is left, and publishing is refused until it is empty:
  ```powershell
  npm run web:check
  ```
  ```powershell
  firebase deploy --only hosting --project tipsyreact
  ```
  It prints an address. If that isn't `https://tipsyreact.web.app`, change it in `src/constants/links.ts` and `eas.json`.
- [ ] **Repair the old data, once, when nobody uses an old version any more** (part 4 gives testers the new one). An old version can still publish parties whose address can be calculated, and the rules can't see the difference.
  - It needs a second secret key, only for this: Project settings, Service accounts, "Generate new private key", saved outside the project folder.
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
  - Afterwards delete this file, and this key (not the one from part 2) under "Manage service account permissions".
- [ ] **Try it on live with two accounts:** ask for a spot, approve it, see the address, send a photo in the chat, block each other, and delete the second account.

## 4. Build
- [ ] **A version for testers.** Expo builds it on its own computers and prints a link to an `.apk`. Say yes when it offers to make a signing key: Expo keeps it for you.
  ```powershell
  npx eas-cli build --profile preview --platform android
  ```
- [ ] Give it to every tester, and have them remove the old app. Now do the repair in part 3.
- [ ] **Try on a real phone** what no emulator can show: how strong a knock feels, "You're in" as a ping from another phone, a tap on a ping while Tipsy is closed (it should open that party), "Use my location" (it should say "Near you" within some seconds), and one printed lift note scanned by a phone without Tipsy.
- [ ] **The version for the store.**
  ```powershell
  npx eas-cli build --profile production --platform android
  ```
- [ ] Download the `.aab` from the link, and look into it. `--web` also asks whether the web pages are online:
  ```powershell
  npm run release:check -- C:\path\to\the.aab --web
  ```

## 5. Store
Texts and pictures: `docs/release/listing.md`. Answers to the forms, and what a reviewer may object to: `docs/release/play-forms.md`. **Read both before you send them: you sign for them.**
- [ ] Play Console, "Create app": Tipsy: House Parties Nearby, English, app, free.
- [ ] Main store listing: texts, icon, feature graphic, screenshots, your email address.
- [ ] "App content": every form, from `play-forms.md`. Make the account for reviewers it describes.
- [ ] Testing, Internal testing: upload the `.aab` by hand. The first one has to be. Install it from the link and try it once more.
- [ ] Testing, Closed testing: the same build, with your testers. A new personal account: 12 people, 14 days in a row, then "Apply for production".
- [ ] Production: choose the countries. Start with Greece, where the demo, the clock and the neighbour's page fit. Then "Send for review".
- [ ] From then on, **look at `reports` in the Firebase console every day**, and act on them. The stores require it, and there is no screen for it yet.

## 6. Merge
- [ ] Look at the check on GitHub for `renewal/13-release`. It should be green.
- [ ] Open a pull request from `renewal/13-release` into `master`, or do it here. The last branch contains all the others.
  ```powershell
  git switch master
  ```
  ```powershell
  git merge --no-ff renewal/13-release
  ```
  ```powershell
  git push
  ```
- [ ] Mark what went to the store:
  ```powershell
  git tag v1.0.0; git push origin v1.0.0
  ```

## Later, in any order
- [ ] **The games need the new rules.** Until part 3 is done, starting a game on the live project is refused. They work in the demo.
- [ ] **The app as a website.** It runs on this computer (`WEB.md`). To put it online, first do part 3, then decide its address (for example `app.` in front of your own domain) and ask Claude for step W6 in `WEB.md`. The publishing itself is yours.
- [ ] **Look at the three appearances on your own phone** and read the cards in `src/copy/decks.en.ts`. They are written to be fit for people who met an hour ago; change any you don't like.
- **Update Node** to 22 LTS (22.13 or newer, https://nodejs.org), then run `npm run setup`. Then ask Claude in a new session: "Upgrade Expo from SDK 54 to the newest, following the notes in `docs/renewal/PROGRESS.md`, step 05." Each month makes the jump bigger, and Google raises the Android version it asks for every August.
- **iPhone.** Needs a paid Apple developer account. Nothing was ever built or tried there. Texts are in `listing.md`.
- **App Check**, so that only your app may talk to the backend. It needs a native library: ask Claude for it. Don't press "Enforce" in the console before: it would lock everybody out.
- **Checked email addresses.** Decide whether somebody must confirm their email before asking to join. It keeps fake accounts away and costs some sign-ups.
- **A screen for reports**, and **crash reports**. Both are missing. A crash service changes the data safety answers.
- **Greek.** The app, the store texts and the legal pages are in English. For people in Greece the legal pages should also be in Greek.
- **Nobody checks birthdays.** The app asks once and says so. Ask your lawyer whether that is enough.
- **Old photo files** of posts deleted before the new functions stay in Storage, under `media/` and `stories/`. New deletions remove the file.
- **Maps** come from OpenFreeMap: free, without a key, and without a promised uptime.
- **The password reset email** is in English and from a Firebase address. To change it: Firebase console, Authentication, Templates.
- **Fewer tokens in Claude:** turn off plugins you don't need (Unity, Spanner, the two Kotlin ones) in the Claude app.

## If something goes wrong
**Old app versions after the rules are live.** From comparing the old code with the new rules; no old version was run against them.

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
