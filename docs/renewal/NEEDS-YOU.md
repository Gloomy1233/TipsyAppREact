# Things only you can do

Steps add items here with exact instructions.

## Urgent: the live app exposes people now (step 04)
These follow from the rules and code in this repo. They were shown on local emulators; the live project was not touched, so check first that its rules are the same (Firebase console, Firestore Database and Storage, "Rules"). Details: P0 in `ISSUES.md`.

- **The hidden address of every party can be calculated** by anyone with an account (P0-1).
- **Private photos, also from direct messages, can be opened, replaced and deleted** by anyone with an account (P0-2, P0-3).
- **One bad entry can crash the app for everyone** (P0-4).
- **A stranger can receive messages meant for someone else** (P0-5).
- **Anyone can see which parties a person goes to**, and when they arrived (P0-6).

Step 06 writes and tests the fixes, but only you can put them live. **You said on 2026-12-30 that only testers use the app, so option 2 applies.** Switch to option 1 before anyone else gets it.
1. **If real people use the app: close it for now.** In the Firebase console, open Firestore Database, Rules. Save a copy of the current text, replace it with this, and press Publish:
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
   Then open Storage, Rules, and do the same with this:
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
   The app stops working for everyone until you put the old texts back. Photo links that were already shared keep working. Both texts were tested on the local emulators.
2. **If only you and testers use it:** don't publish a party at a real home address, and go on with step 05.

After the fix, existing parties still need their public map point rewritten once, because the old one gives the address away. Step 06 prepares that too.

Also, in the console under Firestore Database, Indexes: if you see indexes that are not in `firebase/firestore.indexes.json`, tell step 06. It decides whether P1-1 and P1-2 happen on live.

## From step 01
1. **Approve CodeGraph.** Start a new session in this project and approve the `codegraph` MCP server if asked. It stays off until you do.
2. **Update Node: now blocking.** See "From step 05".
3. **Turn off unrelated plugins** (Unity, Spanner, and the two Kotlin ones). They come from your claude.ai account, and no way to switch them off for this project alone was confirmed. Turn them off in the Claude app's plugin settings if you don't need them elsewhere. Their descriptions cost tokens in every session.
4. **Optional: sign in to the Expo and Firebase tools.** Both plugins include an MCP server that may ask for a login. The skills work without it. Signing in to Firebase gives Claude access to your live project, so leave it until a step needs it.

## From step 05
1. **Update Node** from 20.11.0 to 22 LTS, 22.13 or newer (https://nodejs.org, "LTS" installer, then open a new terminal and run `npm run setup`). The app stays on Expo SDK 54 until then: the dev server of SDK 55 needs Node 20.12 and crashes on 20.11, and SDK 58, the newest, needs 22.13. Nothing else waits for it, but each month makes the jump bigger, and Expo Go in the stores only runs recent versions.
2. **Then ask Claude for the upgrade**, in a new session: "Upgrade Expo from SDK 54 to the newest, following the notes in `docs/renewal/PROGRESS.md`, step 05." The notes list what will break.

## From step 02
1. **Get a map key.** Every map in the app shows "API KEY REQUIRED", in any version that is already installed too. Go to https://carto.com/basemaps, choose "Get your API key" (their page says no account or card is needed; free up to 1 million requests a month for commercial use), and add it to `.env` as `EXPO_PUBLIC_CARTO_API_KEY`. The app doesn't read it yet: a later step connects it. Skip this if you prefer another map provider, and say so when you start step 04.

## From step 03
Nothing here blocks the next steps. Each feature works without it, with the free way named below. Prices and plans were read on 2026-12-29.

1. **Look at `FEATURES.md`** and delete or reorder features there and in the `PROGRESS.md` checklist if you disagree. This is the cheapest moment to change your mind.
2. **Real push notifications** (features 01, 04, 08). Expo Go on Android can't receive them. You need:
   - a development build: `npx eas-cli login`, then `npx eas-cli build --profile development --platform android` (free Expo account; the project id is already in `app.json`);
   - Firebase credentials for Android: in the Firebase console add an Android app with the id `app.tipsy.mobile`, download `google-services.json`, and create a service account key under Project settings, Service accounts. Run `npx eas-cli credentials`, choose Android, then the push key, and upload it there. Never commit the key;
   - for iPhone, a paid Apple developer account. Skip it if you only test on Android.
   - **Free way:** reminders set on the phone itself, the inbox, and one phone upstairs with live mode open.
3. **Blaze plan on Firebase** for Cloud Functions (approvals on the live project, codes, clean-up). It has a free allowance, but needs a card. Set a budget alert when you turn it on. **Free way:** the demo backend and the local emulators do everything.
4. **Publish one web page** (feature 08, later also invite links). It uses Firebase Hosting, which has a free plan. The page and the exact command come with step 11; don't run it before. **Free way:** the preview inside the app, and codes that people type.
