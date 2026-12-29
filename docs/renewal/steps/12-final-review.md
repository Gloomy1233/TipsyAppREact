# Step 12: Final review

Effort: xhigh. Ultracode: yes, one workflow of about 8 agents.
First read `docs/renewal/RULES.md`, `APP.md` and `PROGRESS.md`, all in `docs/renewal/`.

## Goal
Find what the earlier sessions missed, because each of them saw only its own part. Then fix it.

## Do
1. Run a workflow as a pipeline over the changes between `origin/master` and this branch, leaving out lock files, images and `docs/`. Four reviewers search, and each one's findings go to one checker who tries to disprove them:
   - **Between features**: shared state, navigation, notifications and data that two features both touch.
   - **Security and privacy**: rules against the final data model, location, account deletion, blocked people.
   - **Speed and cost**: start-up, map, lists, memory, listeners, reads per session.
   - **Experience**: consistency with `DESIGN.md`, missing states, accessibility, wording, dead ends.
2. While the workflow runs in the background, use the app yourself on the emulator as a new user with no friends, as a host, and as a guest with a bad connection.
3. Merge the findings, fix everything that would hurt a user, and add tests for the fixes. Put the rest in `ISSUES.md` with a reason.
4. Go back through `FEATURES.md` and the original gaps in `APP.md`. State honestly what was delivered, what was reduced and what is missing.

## Done when
- No confirmed P0 or P1 is open.
- `npm run check` passes, and all three walkthroughs work on the emulator.
- `docs/renewal/SUMMARY.md` compares before and after on one page, with images.
