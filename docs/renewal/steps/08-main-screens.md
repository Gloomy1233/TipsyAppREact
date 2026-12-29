# Step 08: Rebuild the main screens

Effort: high. Ultracode: no. No subagents.
First read `docs/renewal/RULES.md`, `APP.md`, `DESIGN.md` and `FEATURES.md`, all in `docs/renewal/`.
Skills: `icons8:ux-check` before building, `icons8:ui-polish` after, `claude-android-qa-plugin:android-emulator-qa` for the emulator run.

## Goal
The path most people take, from first launch to the app's most valuable moment, rebuilt in the new design.

## Do
1. From `APP.md`, list the screens on that path. It probably includes first launch, sign-in, home or map, event details and event creation. Put a checklist of all screens in `PROGRESS.md`, marked 08 or 09.
2. Rethink each screen before restyling it. What is the one thing the person came to do? Remove, merge or reorder whatever gets in the way. Leave natural places for the coming features, but show nothing that doesn't work yet.
3. Let people look around before signing in, if the backend rules can allow it safely. Ask for each permission at the moment it is needed, with a reason, and keep the app usable when it is refused.
4. Build with the kit. If something is missing, add it to the kit rather than to the screen. Cover loading, empty, error, offline and very long content on every screen.
5. Treat the map as a main surface: styled to match, clustered markers, smooth panning, and a list alternative for screen reader users. Keep the map data credit visible.
6. Finish, run and commit one screen before starting the next.

## Done when
- The whole path works on the emulator in dark and light, on a large and a small screen.
- After images are in `docs/renewal/after/`.
- No old styles are left in the rebuilt screens, and `npm run check` passes.
