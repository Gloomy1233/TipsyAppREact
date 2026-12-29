# Step 02: Understand the app

Effort: high. Ultracode: no. No subagents.
First read `docs/renewal/RULES.md` and `docs/renewal/PROGRESS.md`.

## Goal
One document, `docs/renewal/APP.md`, so good that later sessions don't need to explore the code. No code changes.

## Do
1. Start with the README, `package.json`, `app.config.js` and the Firebase config. Then follow the real flows through CodeGraph: launch, sign-in, the main tabs, the map, creating an event, and whatever else exists.
2. Use the app on the emulator. Go through every reachable screen and save one small screenshot per screen in `docs/renewal/before/`. Note what is confusing, broken, slow or unfinished as a first-time user would meet it.
3. Write `APP.md`, 300 lines at most, with file paths throughout:
   - **What it is**: who it is for, the problem it solves, the one moment where it is most valuable. Separate what the code proves from what you infer.
   - **Screens**: a table with route, file, purpose, data used, and state (works, partial, broken, stub).
   - **Flows**: the 3 to 5 that matter, step by step.
   - **Data**: collections or tables, fields, who can read and write, where each is used.
   - **Structure**: state, services, navigation, styling, shared components, native modules.
   - **Outside services**: maps, tiles, geocoding, notifications, sign-in, with their limits and terms.
   - **Promised but missing**: stubs, dead buttons, unused code, features the UI hints at.
   - **What the app will need**: product, interface, backend and trust gaps, ordered by how much they hurt a real user.
   - **Problems noticed**: short leads for the audit step, marked as unconfirmed.

## Done when
- Every route in the project appears in the screens table.
- Someone who has never seen the code could explain the app and find any feature's file from `APP.md` alone.
- You spot-checked ten file references in `APP.md` and they are right.
