# Things only you can do

Steps add items here with exact instructions.

## From step 01
1. **Approve CodeGraph.** Start a new session in this project and approve the `codegraph` MCP server if asked. It stays off until you do.
2. **Update Node** from 20.11.0 to the current 22 LTS (https://nodejs.org). React Native 0.81 wants 20.19.4 or newer, and `expo-doctor` wants 22.13 or newer. Things run today with warnings, but step 05 needs this. Afterward, run `npm ci --legacy-peer-deps` again.
3. **Turn off unrelated plugins** (Unity, Spanner, and the two Kotlin ones). They come from your claude.ai account, and no way to switch them off for this project alone was confirmed. Turn them off in the Claude app's plugin settings if you don't need them elsewhere. Their descriptions cost tokens in every session.
4. **Optional: sign in to the Expo and Firebase tools.** Both plugins include an MCP server that may ask for a login. The skills work without it. Signing in to Firebase gives Claude access to your live project, so leave it until a step needs it.

## From step 02
1. **Get a map key.** Every map in the app shows "API KEY REQUIRED", in any version that is already installed too. Go to https://carto.com/basemaps, choose "Get your API key" (their page says no account or card is needed; free up to 1 million requests a month for commercial use), and add it to `.env` as `EXPO_PUBLIC_CARTO_API_KEY`. The app doesn't read it yet: a later step connects it. Skip this if you prefer another map provider, and say so when you start step 03.
