# Step 06: Fix the issues

Effort: high. Ultracode: no. No subagents.
First read `docs/renewal/RULES.md`, `APP.md` and `ISSUES.md`, all in `docs/renewal/`.
Skill: `zizi-skills:debugging-and-error-recovery` for anything whose cause isn't obvious.

## Goal
Every P0 and P1 fixed at the cause, and as many P2 as fit.

## Do
1. Check which issues step 05 already resolved and mark them.
2. Take the rest in severity order. For each: reproduce it with a failing test where a test makes sense, fix the cause, look for the same mistake elsewhere through CodeGraph, and confirm the test passes.
3. For Firebase rules, start from no access and allow only what the app needs. Write tests for what must be refused as well as what must be allowed. Test on the emulators only. Put the exact deploy command in `NEEDS-YOU.md`, with a note on whether older installed versions of the app would break.
4. Skip P2 issues that are purely visual; the redesign replaces those screens. Mark them "handled in 08/09".
5. Commit per issue or tight group, with the issue ID in the message.

## Done when
- Each issue in `ISSUES.md` is marked fixed (with commit), deferred (with reason) or not a problem (with evidence).
- `npm run check` passes and the flows you touched work on the emulator.
