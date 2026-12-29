# Step 05: Foundation

Effort: high. Ultracode: no. No subagents.
First read `docs/renewal/RULES.md`, `APP.md` and the P0 and P1 parts of `ISSUES.md`, all in `docs/renewal/`.
Skills, if installed: the Expo plugin's upgrade skill, `testing-react-native-apps`.

## Goal
A base that the redesign and the features can be built on without breaking things unnoticed. The app looks and behaves the same afterward.

## Do
1. **Upgrade.** Move to the current stable Expo SDK, one SDK version at a time, following Expo's upgrade notes and using `npx expo install --fix`. Check the required Node version first; if Node has to be updated, put it in `NEEDS-YOU.md` and go as far as the current version allows. Commit each version separately, with the app starting on the emulator each time.
2. **Type safety.** Turn on strict TypeScript if it is off. Fix the errors properly, without blanket `any` or ignore comments. Give Firestore documents typed converters, checked when read.
3. **Data access.** If screens call Firebase directly, move those calls into a small typed service layer. Keep it plain.
4. **Tests.** Set up unit and component tests, plus rules tests on the Firebase emulators. Cover the flows listed in `APP.md`. Test behavior a user would notice, not implementation details.
5. **Checks.** Add one `npm run check` command for types, lint and tests, and a GitHub Actions workflow that runs it on push.
6. **Failures.** Add an error boundary and a single place where errors are reported, without sending them to any new outside service.
7. **Clean up.** Remove dead code and unused dependencies you can prove are unused.

## Done when
- `npm run check` passes and fails when you deliberately break something.
- The main flows still work on the emulator.
- `APP.md` and `CLAUDE.md` match the new structure.
