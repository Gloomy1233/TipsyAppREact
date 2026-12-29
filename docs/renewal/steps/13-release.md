# Step 13: Get ready to release

Effort: medium. Ultracode: no. No subagents.
First read `docs/renewal/RULES.md`, `SUMMARY.md` and `NEEDS-YOU.md`, all in `docs/renewal/`.
Skills: `zizi-skills:app-store` for the listing, and the Expo plugin's deployment skill if it is installed.

## Goal
Everything prepared so that the user only has to sign in, check and press publish.

## Do
1. App icon with Android adaptive and single-color versions, splash screen and notification icon, all in the style of `DESIGN.md`.
2. Development, preview and production profiles in `eas.json`, versioning, and a check that no development screen, log or test key ends up in a release build.
3. Build a release version locally with Android Studio's tools and run it on the emulator. Check start-up time and app size. If signing or an account is needed, stop at that point and add it to `NEEDS-YOU.md`.
4. Store listing drafts in `docs/release/`: title, short and full description, screenshots from the real app, and release notes. Check the current length limits and policies on the store's own pages, including those for age rating, alcohol, user content, location and account deletion.
5. Drafts of the privacy policy and the data safety answers, based on what the code really collects. Mark them as drafts that the user has to review.
6. A README that explains the app, setup, commands and structure.
7. Put `NEEDS-YOU.md` in order as a checklist: accounts, keys, Firebase deploy, build, store, merge.

## Done when
- A release build ran on the emulator, or the exact blocker is written down.
- The user can go from this branch to a published app by following `NEEDS-YOU.md` from top to bottom.
