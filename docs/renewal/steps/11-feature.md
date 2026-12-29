# Step 11: Build one feature (repeat)

Effort: high. Ultracode: no. No subagents.
First read `docs/renewal/RULES.md`, `APP.md`, `DESIGN.md`, `DATA.md`, `DEMO.md` and `PROGRESS.md`, all in `docs/renewal/`.

## Goal
The next unchecked feature in the `PROGRESS.md` checklist, completely finished. One feature per session.

## Do
1. Pick the first unchecked feature and read only its brief in `docs/renewal/features/`. Create branch `renewal/11-<feature-name>` from the current one. If every feature is checked, stop and tell the user to run step 12.
2. Challenge the brief for a few minutes. If you now see a simpler or more delightful version, build that one and record the change in the brief.
3. Build it end to end with the existing kit, services and rules: the way in, the main flow, the way out, and how people discover it the first time.
4. Cover what the brief says about empty, offline, refused permission, two people acting at once, blocked people and misuse.
5. Give it one moment that feels special, in the style set by `DESIGN.md`.
6. Fill the demo city with every case in the brief's "Demo city" list, as `RULES.md` says. If the other person must react, let the demo person do it after a few seconds.
7. Test the logic and the rules. Then run the full flow on the emulator with sample data, as two different users if it involves more than one person.

## Done when
- Every acceptance check in the brief was run, with the result written in `PROGRESS.md`.
- `npm run check` and `npm run demo:check` pass, and the main flows still work.
- Every state of the feature can be opened by hand from `DEMO.md`.
- `APP.md` includes the new screens and files, and the feature is checked off.
- The closing message says how to try it and which features remain.
