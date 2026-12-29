# Things only you can do

Steps add items here with exact instructions.

## From step 01
1. **Approve CodeGraph.** Start a new session in this project and approve the `codegraph` MCP server if asked. It stays off until you do.
2. **Update Node** from 20.11.0 to the current 22 LTS (https://nodejs.org). React Native 0.81 wants 20.19.4 or newer, and `expo-doctor` wants 22.13 or newer. Things run today with warnings, but step 05 needs this. Afterward, run `npm ci --legacy-peer-deps` again.
3. **Turn off unrelated plugins** (Unity, Spanner, and the two Kotlin ones). They come from your claude.ai account, and no way to switch them off for this project alone was confirmed. Turn them off in the Claude app's plugin settings if you don't need them elsewhere. Their descriptions cost tokens in every session.
4. **Optional: sign in to the Expo and Firebase tools.** Both plugins include an MCP server that may ask for a login. The skills work without it. Signing in to Firebase gives Claude access to your live project, so leave it until a step needs it.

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
